/**
 * Collects the records one daily step could not handle. The step carries on with the rest, then reports them
 * all at the end, so a record that fails every day does not go unnoticed.
 */
export class StepProblems {
  private readonly failed: string[] = [];
  private firstReason = "";

  constructor(private readonly label: string) {}

  add(id: string, error: unknown): void {
    console.error(`[${this.label}]`, id, error);
    this.firstReason ||= error instanceof Error ? error.message : String(error);
    this.failed.push(id);
  }

  throwIfAny(): void {
    if (this.failed.length === 0) return;
    const more = this.failed.length > 5 ? ` and ${this.failed.length - 5} more` : "";
    throw new Error(`could not handle ${this.failed.slice(0, 5).join(", ")}${more} (${this.firstReason.slice(0, 150)})`);
  }
}
