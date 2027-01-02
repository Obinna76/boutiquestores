import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { runWithFeedback, useFeedbackStore } from "@/lib/store/feedback-store";
import { workspacePageFor } from "@/components/partner/workspace-page";

const view = () => useFeedbackStore.getState().view;

beforeEach(() => useFeedbackStore.setState({ view: null }));

test("processing shows until the work is done, then success, and OK runs what follows", async () => {
  let left = false;
  let finish = () => {};
  const running = runWithFeedback(
    { processing: "Saving…", success: "Saved", onOk: () => (left = true) },
    () => new Promise<void>((resolve) => (finish = resolve)),
  );
  assert.equal(view()?.kind, "processing");
  // It cannot be closed part way.
  useFeedbackStore.getState().close();
  assert.equal(view()?.kind, "processing");
  finish();
  assert.equal(await running, true);
  assert.equal(view()?.title, "Saved");
  assert.equal(left, false);
  useFeedbackStore.getState().close();
  assert.equal(view(), null);
  assert.equal(left, true);
});

test("a failure says what went wrong and does not move on", async () => {
  let left = false;
  const worked = await runWithFeedback({ processing: "Saving…", success: "Saved", onOk: () => (left = true) }, async () => {
    throw new Error("No connection.");
  });
  assert.equal(worked, false);
  assert.equal(view()?.kind, "error");
  assert.equal(view()?.message, "No connection.");
  useFeedbackStore.getState().close();
  assert.equal(left, false);
});

test("an error the page answers itself just closes the screen", async () => {
  const worked = await runWithFeedback({ processing: "Sending…", success: "Sent", ignore: () => true }, async () => {
    throw new Error("Code needed");
  });
  assert.equal(worked, false);
  assert.equal(view(), null);
});

test("the add product page has a title and a way back", () => {
  const page = workspacePageFor("/sell/products/new", new URLSearchParams());
  assert.equal(page?.title, "Add product");
  assert.equal(page?.back?.fallback, "/sell/dashboard?tab=products");
});
