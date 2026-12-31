import assert from "node:assert/strict";
import { test } from "node:test";
import { emailProblem } from "@/lib/validation/email";
import { newEmailProblem } from "@/lib/validation/email-domain";
import { checkoutFormSchema } from "@/lib/validation/checkout";

const fail = (code: string) => async () => { throw Object.assign(new Error(code), { code }); };
type Dns = NonNullable<Parameters<typeof newEmailProblem>[1]>;
const dns = (mx: unknown, address: unknown = fail("ENODATA")) => ({ resolveMx: mx, resolve4: address, resolve6: address }) as Dns;

test("extra letters after gmail.com are caught, with the right address suggested", () => {
  assert.equal(emailProblem("ada.obi@gmail.comabcdef"), "This email looks wrong. Did you mean ada.obi@gmail.com?");
});

test("common typing mistakes are caught", () => {
  for (const domain of ["gmial.com", "gmail.con", "gmail.co", "gmail.com.ng", "GMAIL.CM", "gamil.com", "yahoo.con", "yaho.com", "hotmial.com", "outlook.comm", "myshop.con"]) {
    assert.match(emailProblem(`ada@${domain}`) ?? "", /Did you mean/, domain);
  }
  for (const email of ["", "ada", "ada@", "@gmail.com", "ada@gmail", "a b@gmail.com", "a@b@gmail.com", "ada.@gmail.com", "a..b@gmail.com", "ada@gmail..com"]) {
    assert.equal(emailProblem(email), "Enter a valid email address.", email);
  }
});

test("misspelled providers get the right suggestion", () => {
  const cases: Record<string, string> = {
    "gmail.com": "gmaik gmial gmai gamil gnail gmal gmaill gmali ggmail gmil gmaii",
    "yahoo.com": "yahoooo yaho yahooo yhoo yahho",
    "hotmail.com": "hotmaul hotmial hotmai hotmil hotmaill",
    "outlook.com": "outlokk outlok outloook outllook",
    "icloud.com": "icloudd iclouddd iclud iclod icoud icloude",
  };
  for (const [right, names] of Object.entries(cases)) {
    for (const name of names.split(" ")) {
      assert.equal(emailProblem(`mean@${name}.com`), `This email looks wrong. Did you mean mean@${right}?`, name);
    }
  }
});

test("Nigerian addresses and real look-alikes are never questioned", () => {
  for (const domain of ["jumia.com.ng", "cbn.gov.ng", "yahoo.com.ng", "ui.edu.ng", "mtn.ng", "abc.org.ng", "gtbank.com", "konga.com", "mail.com", "ymail.com", "email.com", "email.co", "fmail.com", "zmail.com", "cloud.com", "gmx.com", "live.com", "aol.com", "yahoo.community"]) {
    assert.equal(emailProblem(`ada@${domain}`), null, domain);
  }
});

test("real addresses are accepted", () => {
  for (const email of ["ada@gmail.com", " Ada.Obi+shop@Gmail.com ", "a@yahoo.com", "a@yahoo.co.uk", "a@ymail.com", "a@mail.com", "a@hotmail.co.uk", "a@hotmail.fr", "a@live.com", "a@outlook.fr", "a@boutiquestores.ng", "a@unn.edu.ng", "a@shop.company", "a@icloud.com", "a@proton.me"]) {
    assert.equal(emailProblem(email), null, email);
  }
});

test("a domain that does not exist or takes no email is refused", async () => {
  assert.match((await newEmailProblem("a@nope.example", dns(fail("ENOTFOUND")))) ?? "", /cannot receive email/);
  assert.match((await newEmailProblem("a@nomail.ng", dns(async () => [{ exchange: "", priority: 0 }]))) ?? "", /cannot receive email/);
  assert.match((await newEmailProblem("a@empty.ng", dns(fail("ENODATA")))) ?? "", /cannot receive email/);
});

test("a working domain, or a lookup that fails, is let through", async () => {
  assert.equal(await newEmailProblem("a@shop.ng", dns(async () => [{ exchange: "mx.shop.ng", priority: 1 }])), null);
  assert.equal(await newEmailProblem("a@shop.ng", dns(fail("ENODATA"), async () => ["1.2.3.4"])), null);
  assert.equal(await newEmailProblem("a@shop.ng", dns(fail("ETIMEOUT"))), null);
  assert.equal(await newEmailProblem("a@shop.ng", dns(fail("ENODATA"), fail("ESERVFAIL"))), null);
});

test("checkout shows the email problem beside the email box", () => {
  const form = { fullName: "Ada Obi", phone: "08012345678", fulfillmentType: "pickup", paymentMethod: "paystack" };
  assert.equal(checkoutFormSchema.safeParse({ ...form, email: "ada@gmail.com" }).success, true);
  const wrong = checkoutFormSchema.safeParse({ ...form, email: "ada@gmail.comabc" });
  assert.deepEqual(wrong.error?.issues.map((issue) => issue.path[0]), ["email"]);
});
