import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { FollowError, getShopLive, isFollowingShop, setShopFollow } from "@/lib/follows/follows";
import { setSellerFollowerBoost } from "@/lib/sellers/sellers";
import { read, reset, seed } from "./fake-firebase";

beforeEach(() => {
  reset();
  seed("sellers", "ada", { status: "approved", businessName: "Ada" });
});

test("following counts each customer once", async () => {
  await setShopFollow("u1", "ada", true);
  await setShopFollow("u1", "ada", true);
  const second = await setShopFollow("u2", "ada", true);

  assert.equal(second.followerCount, 2);
  assert.equal((await getShopLive("ada")).followerCount, 2);
  assert.equal(await isFollowingShop("u1", "ada"), true);
});

test("unfollowing takes one away and never goes below zero", async () => {
  await setShopFollow("u1", "ada", true);
  await setShopFollow("u1", "ada", false);
  await setShopFollow("u1", "ada", false);

  assert.equal(read("sellers", "ada").followerCount, 0);
  assert.equal(await isFollowingShop("u1", "ada"), false);
});

test("only an approved shop can be followed, but any can be unfollowed", async () => {
  await setShopFollow("u1", "ada", true);
  seed("sellers", "ada", { status: "suspended", followerCount: 1 });

  await assert.rejects(setShopFollow("u2", "ada", true), FollowError);
  assert.equal((await setShopFollow("u1", "ada", false)).followerCount, 0);
  await assert.rejects(setShopFollow("u1", "nobody", true), FollowError);
});

test("starting followers show on top of real ones and are not counted as real", async () => {
  await setShopFollow("u1", "ada", true);
  await setSellerFollowerBoost("ada", 500);

  assert.equal((await getShopLive("ada")).followerCount, 501);
  assert.equal((await setShopFollow("u2", "ada", true)).followerCount, 502);
  assert.equal((await setShopFollow("u2", "ada", false)).followerCount, 501);
  assert.equal(read("sellers", "ada").followerCount, 1);
});

test("a shop uses the default banner until the seller picks their photo", async () => {
  assert.equal((await getShopLive("ada")).banner, "default");
  seed("sellers", "ada", { status: "approved", shopBanner: "photo" });
  assert.equal((await getShopLive("ada")).banner, "photo");
});
