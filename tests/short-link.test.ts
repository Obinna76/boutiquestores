import "./short-link-env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { shortLinkTarget } from "@/lib/sellers/short-link";

const go = (name: string, path = "/", search = "") => shortLinkTarget(`${name}.boutiquestores.ng`, path, search)?.href ?? null;

test("a shop's short link opens its shop", () => {
  assert.equal(go("ada"), "https://www.boutiquestores.ng/ada");
});

test("the sell address opens the page for sellers", () => {
  assert.equal(go("sell"), "https://www.boutiquestores.ng/sell");
  assert.equal(go("sell", "/", "?ref=flyer"), "https://www.boutiquestores.ng/sell?ref=flyer");
  assert.equal(go("sell", "/sell/dashboard"), "https://www.boutiquestores.ng/sell/dashboard");
});

test("other names of our own open the front page, and the shop's own address is left alone", () => {
  assert.equal(go("support"), "https://www.boutiquestores.ng/");
  assert.equal(go("www"), null);
});
