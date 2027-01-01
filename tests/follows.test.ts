import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { FollowError, getFollowerCount, isFollowingShop, setShopFollow } from "@/lib/follows/follows";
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
  assert.equal(await getFollowerCount("ada"), 2);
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

  assert.equal(await getFollowerCount("ada"), 501);
  assert.equal((await setShopFollow("u2", "ada", true)).followerCount, 502);
  assert.equal((await setShopFollow("u2", "ada", false)).followerCount, 501);
  assert.equal(read("sellers", "ada").followerCount, 1);
});
