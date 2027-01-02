import { create } from "zustand";

export interface FeedbackView {
  kind: "processing" | "success" | "error";
  title: string;
  message?: string;
  /** Runs when the person taps OK after a success. */
  onOk?: () => void;
}

/** The one "Processing… then Done" screen. `FeedbackDialog` draws it. */
export const useFeedbackStore = create<{ view: FeedbackView | null; close: () => void }>((set, get) => ({
  view: null,
  close: () => {
    const { view } = get();
    // It stays up until the work is finished, so nothing is sent twice.
    if (!view || view.kind === "processing") return;
    set({ view: null });
    if (view.kind === "success") view.onOk?.();
  },
}));

export function showSuccess(title: string, message?: string) {
  useFeedbackStore.setState({ view: { kind: "success", title, message } });
}

/** Tells the person why something they tapped was not done. */
export function showError(title: string, message?: string) {
  useFeedbackStore.setState({ view: { kind: "error", title, message } });
}

interface FeedbackText {
  processing: string;
  success: string;
  message?: string;
  onOk?: () => void;
  /** Return true for an error the page itself answers, so the screen just closes. */
  ignore?: (error: unknown) => boolean;
}

/**
 * Shows the processing screen while `task` runs, then what came of it.
 * Returns false when the task failed; the reason has then been shown.
 */
export async function runWithFeedback(text: FeedbackText, task: () => Promise<unknown>): Promise<boolean> {
  useFeedbackStore.setState({ view: { kind: "processing", title: text.processing } });
  try {
    await task();
  } catch (error) {
    useFeedbackStore.setState({
      view: text.ignore?.(error)
        ? null
        : { kind: "error", title: "That did not work", message: error instanceof Error ? error.message : "Please try again." },
    });
    return false;
  }
  useFeedbackStore.setState({ view: { kind: "success", title: text.success, message: text.message, onOk: text.onOk } });
  return true;
}
