import assert from "node:assert/strict";
import test from "node:test";
import { resolveHelcimDeveloperTestCase } from "./helcim.ts";

test("accepts a valid Helcim test card", () => {
  const result = resolveHelcimDeveloperTestCase({
    cardNumber: "4124939999999990",
    expiryMonth: 1,
    expiryYear: 2028,
    cvv: "100",
  });

  assert.equal(result.isSuccess, true);
  assert.equal(result.responseCode, "APPROVED");
});

test("returns a known Helcim CVV decline for CVV values 200+", () => {
  const result = resolveHelcimDeveloperTestCase({
    cardNumber: "4124939999999990",
    expiryMonth: 1,
    expiryYear: 2028,
    cvv: "200",
  });

  assert.equal(result.isSuccess, false);
  assert.match(result.responseText, /DECLINE CVV2/i);
});
