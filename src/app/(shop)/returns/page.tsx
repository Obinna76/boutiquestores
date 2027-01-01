import type { Metadata } from "next";
import { PolicyPage, PolicySection } from "@/components/policy/PolicyPage";
import { STORE_INFO } from "@/lib/constants/store";

export const metadata: Metadata = {
  title: "Returns and Refunds",
  description: `How returns, cancellations and refunds work at ${STORE_INFO.name}.`,
  alternates: { canonical: "/returns" },
};

export default function ReturnsPage() {
  return (
    <PolicyPage
      title="Returns and Refunds"
      intro="This page explains how to confirm your delivery, what happens when a seller cannot hand over your items, how to exchange or return an item, how to cancel, and how refunds are paid."
    >
      <PolicySection heading="Confirming your delivery">
        <p>
          Open your order on the tracking page and tap <strong className="text-ink">Received</strong> once your items arrive. If you do not confirm, the order closes automatically three days after delivery and the seller is paid.
        </p>
      </PolicySection>

      <PolicySection heading="When a seller cannot hand over your items">
        <p>
          Sellers must hand their items to us within 48 hours of your order being paid. If a seller misses that deadline, the items from that seller are cancelled and you are refunded for them. Items from other sellers in the same order are still delivered.
        </p>
        <p>
          We will email you when this happens. To receive your refund, add your bank account on the tracking page using your order code and phone number. Nothing else is needed.
        </p>
      </PolicySection>

      <PolicySection heading="Exchanges">
        <p>
          If you would like a different size or colour, you can ask for an exchange within three days of delivery. The item must be unworn and unaltered, and the size or colour you want must be in stock. You pay for sending the item back.
        </p>
        <p>We do not give refunds for a change of mind. Wrong, faulty or damaged items are covered in the next section.</p>
        <p>
          To ask for an exchange, call {STORE_INFO.phoneDisplay} or WhatsApp {STORE_INFO.whatsappDisplay} with your order code.
        </p>
      </PolicySection>

      <PolicySection heading="Wrong, faulty or damaged items">
        <p>
          If an item is the wrong one, faulty or damaged, tell us within three days of delivery. Call or WhatsApp us with your order code and send a photo of the item and its packaging. We will arrange a replacement or a refund, and we pay for the return delivery.
        </p>
        <p>
          Please check your items before you tap <strong className="text-ink">Received</strong>.
        </p>
      </PolicySection>

      <PolicySection heading="Items that are not original or not new">
        <p>
          Every item we sell must be new and original. If you think yours is fake or has been used before, tell us within three days of delivery. Call or WhatsApp us with your order code and send clear photos of the item, its labels and its packaging.
        </p>
        <p>
          We will check it with the seller. If we confirm that it is fake or used, we refund you in full for that item and pay for the return delivery. Sellers who send fake or used items can be removed from {STORE_INFO.name}.
        </p>
      </PolicySection>

      <PolicySection heading="Cancelling an order">
        <p>
          You can cancel a paid order at any time before the seller hands the item over for delivery. Call {STORE_INFO.phoneDisplay} or WhatsApp {STORE_INFO.whatsappDisplay} with your order code and you will get a full refund. After the item has been handed over, the order can no longer be cancelled.
        </p>
      </PolicySection>

      <PolicySection heading="How refunds are paid">
        <p>
          Refunds are paid to the bank account you add on the tracking page, within 24 hours of the refund being approved. Please add your account details as soon as you can, because we cannot pay the refund without them.
        </p>
      </PolicySection>

      <PolicySection heading="Your legal rights">
        <p>Nothing on this page limits any rights you have under Nigerian consumer law.</p>
      </PolicySection>
    </PolicyPage>
  );
}
