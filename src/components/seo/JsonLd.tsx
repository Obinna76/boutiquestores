import { serializeStructuredData, type StructuredData } from "@/lib/seo/structured-data";

/** Labels for search engines. Nothing is shown on the page. */
export function JsonLd({ data }: { data: StructuredData }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeStructuredData(data) }} />;
}
