import { notFound } from "next/navigation";

/** Any admin address with no page. Without this, the shop's "not found" page would show. */
export default function MissingAdminPage() {
  notFound();
}
