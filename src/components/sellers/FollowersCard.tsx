import { Card } from "@/components/partner/workspace";

/** How many customers follow the seller's shop. */
export function FollowersCard({ count }: { count: number }) {
  return (
    <Card title="Followers">
      <p className="text-3xl font-extrabold tabular-nums">{count.toLocaleString("en-NG")}</p>
      <p className="mt-1 text-sm text-[#6E6A63]">
        {count === 0 ? "Share your shop link so customers can follow you." : `${count === 1 ? "Customer follows" : "Customers follow"} your shop.`}
      </p>
    </Card>
  );
}
