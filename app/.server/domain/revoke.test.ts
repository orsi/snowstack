import assert from "node:assert/strict";
import test from "node:test";
import { revokeDomain } from "./revoke.ts";

test("revokeDomain resolves a successful OpenSRS revoke response", async () => {
  process.env.OPENSRS_RESELLER_USERNAME = "test-user";
  process.env.OPENSRS_API_KEY = "test-api-key";

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      `<?xml version='1.0' encoding='UTF-8' standalone='no'?>
<!DOCTYPE OPS_envelope SYSTEM "ops.dtd">
<OPS_envelope>
  <header><version>0.9</version></header>
  <body>
    <data_block>
      <dt_assoc>
        <item key="protocol">XCP</item>
        <item key="object">DOMAIN</item>
        <item key="action">REPLY</item>
        <item key="is_success">1</item>
        <item key="response_text">Domain example.ca revoked successfully</item>
        <item key="response_code">200</item>
        <item key="attributes">
          <dt_assoc>
            <item key="charge">0</item>
            <item key="price">0</item>
            <item key="total_refund">15.00</item>
            <item key="deletion_id">43062543</item>
          </dt_assoc>
        </item>
      </dt_assoc>
    </data_block>
  </body>
</OPS_envelope>`,
      {
        status: 200,
        headers: { "Content-Type": "text/xml" },
      },
    ) as Response;

  try {
    const result = await revokeDomain("example.ca", "user-123", {
      notes: "dashboard revoke test",
    });

    assert.equal(result.isSuccess, true);
    assert.equal(result.responseCode, "200");
    assert.equal(result.deletionId, "43062543");
    assert.equal(result.totalRefund, 15);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.OPENSRS_RESELLER_USERNAME;
    delete process.env.OPENSRS_API_KEY;
  }
});
