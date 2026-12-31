import Link from "next/link";
import { adminPath } from "@/lib/utils/admin-path";

export default function AdminNotFound() {
  return (
    <div className="rounded-2xl border border-[#E9E5DC] bg-white px-6 py-16 text-center">
      <h1 className="font-sans text-xl font-extrabold text-[#111111]">Page not found</h1>
      <p className="mt-2 text-sm text-[#5D5952]">This admin page has moved or does not exist.</p>
      <Link href={adminPath()} className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover">
        Admin home
      </Link>
    </div>
  );
}
