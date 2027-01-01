import assert from "node:assert/strict";
import { test } from "node:test";
import { RESERVED_SHOP_NAMES } from "@/lib/sellers/shop-slug";
import { businessRoute } from "@/lib/utils/business-host";

const SHOP = "www.boutiquestores.ng";
const BUSINESS = "business.boutiquestores.ng";
const sites = { shop: `https://${SHOP}`, business: `https://${BUSINESS}` };
const go = (host: string, path: string, search = "") => {
  const route = businessRoute(sites, host, path, search);
  if (!route) return null;
  return route.action === "redirect" ? route.url.href : route.action === "rewrite" ? `shows ${route.pathname}` : "shows";
};

test("the business address shows business pages, and its front page is the business home", () => {
  assert.equal(go(BUSINESS, "/"), "shows /business");
  for (const path of ["/business", "/sell", "/sell/dashboard", "/ride", "/ride/delivery/1/2", "/collect/enugu", "/api/seller/orders"]) {
    assert.equal(go(BUSINESS, path), "shows");
  }
});

test("old business links on the shop move to the business address and keep their query", () => {
  assert.equal(go(SHOP, "/sell/dashboard", "?tab=orders&show=new"), `https://${BUSINESS}/sell/dashboard?tab=orders&show=new`);
  for (const path of ["/business", "/sell", "/ride", "/collect"]) assert.equal(go(SHOP, path), `https://${BUSINESS}${path}`);
});

test("shop pages stay on the shop, including names that only start like a business page", () => {
  for (const path of ["/", "/shop", "/adult-collection", "/selling-point", "/rider-wears", "/checkout", "/api/paystack/callback"]) {
    assert.equal(go(SHOP, path), null);
  }
  assert.equal(go(BUSINESS, "/shop", "?category=bags"), `https://${SHOP}/shop?category=bags`);
  assert.equal(go(BUSINESS, "/admin"), `https://${SHOP}/admin`);
});

test("a path cannot send anyone to another website", () => {
  assert.equal(new URL(go(BUSINESS, "//evil.example/x")!).host, SHOP);
});

test("the misspelling goes to the right address, and other addresses are left alone", () => {
  assert.equal(go("bussiness.boutiquestores.ng", "/sell"), `https://${BUSINESS}/sell`);
  assert.equal(go("ada.boutiquestores.ng", "/"), null);
  assert.equal(go("admin.boutiquestores.ng", "/sell"), null);
});

test("no redirect leads to another redirect", () => {
  for (const host of [SHOP, BUSINESS, "bussiness.boutiquestores.ng"]) {
    for (const path of ["/business", "/sell", "/ride/list/new", "/collect"]) {
      const target = go(host, path);
      if (!target?.startsWith("https://")) continue;
      const next = new URL(target);
      assert.ok(!go(next.host, next.pathname)?.startsWith("https://"));
    }
  }
});

test("no shop can take the addresses we use", () => {
  for (const name of ["9ja", "business", "bussiness", "www", "admin"]) assert.ok(RESERVED_SHOP_NAMES.has(name));
});
