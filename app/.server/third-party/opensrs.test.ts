import assert from "node:assert/strict";
import test from "node:test";
import { getDomainTypeList } from "./opensrs.ts";

function listResponse(
  extResults: string,
  isSuccess = "1",
  responseText = "Command Successful",
): string {
  return `<?xml version='1.0' encoding='UTF-8' standalone='no'?>
<!DOCTYPE OPS_envelope SYSTEM "ops.dtd">
<OPS_envelope>
  <header><version>0.9</version></header>
  <body>
    <data_block>
      <dt_assoc>
        <item key="protocol">XCP</item>
        <item key="object">DOMAIN</item>
        <item key="action">REPLY</item>
        <item key="is_success">${isSuccess}</item>
        <item key="response_text">${responseText}</item>
        <item key="response_code">200</item>
        <item key="attributes">
          <dt_assoc>
            <item key="ext_results">
              <dt_array>${extResults}</dt_array>
            </item>
            <item key="count">2</item>
            <item key="remainder">0</item>
          </dt_assoc>
        </item>
      </dt_assoc>
    </data_block>
  </body>
</OPS_envelope>`;
}

function domainEntry(index: number, domain: string, details: string): string {
  return `<item key="${index}">
    <dt_assoc>
      <item key="${domain}">
        <dt_assoc>${details}</dt_assoc>
      </item>
    </dt_assoc>
  </item>`;
}

test("getDomainTypeList maps each domain from one type=list response", async () => {
  process.env.OPENSRS_RESELLER_USERNAME = "test-user";
  process.env.OPENSRS_API_KEY = "test-api-key";

  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  let requestBody = "";
  globalThis.fetch = async (_input, init) => {
    requestCount += 1;
    requestBody = String(init?.body ?? "");
    return new Response(
      listResponse(
        domainEntry(
          0,
          "example.ca",
          `<item key="auto_renew">1</item>
           <item key="expiredate">2999-01-03 06:48:18</item>
           <item key="sponsoring_rsp">1</item>
           <item key="lock_state">1</item>
           <item key="let_expire">0</item>
           <item key="has_whois_privacy">0</item>`,
        ) +
          domainEntry(
            1,
            "otherdomain.net",
            `<item key="auto_renew">0</item>
             <item key="expiredate">2000-01-03 06:48:18</item>
             <item key="sponsoring_rsp">1</item>
             <item key="lock_state">0</item>
             <item key="let_expire">1</item>
             <item key="has_whois_privacy">0</item>`,
          ),
      ),
      { status: 200, headers: { "Content-Type": "text/xml" } },
    ) as Response;
  };

  try {
    const result = await getDomainTypeList("example.ca");

    assert.equal(requestCount, 1);
    assert.match(requestBody, /<item key="type">list<\/item>/);
    assert.match(requestBody, /<item key="domain">example.ca<\/item>/);
    assert.equal(result.isSuccess, true);
    assert.deepEqual(result.domains["example.ca"], {
      status: "active",
      expiresAt: "2999-01-03 06:48:18",
      autoRenew: true,
      letExpire: false,
      lockState: true,
    });
    assert.deepEqual(result.domains["otherdomain.net"], {
      status: "inactive",
      expiresAt: "2000-01-03 06:48:18",
      autoRenew: false,
      letExpire: true,
      lockState: false,
    });
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.OPENSRS_RESELLER_USERNAME;
    delete process.env.OPENSRS_API_KEY;
  }
});

test("getDomainTypeList returns no domains when the reply fails", async () => {
  process.env.OPENSRS_RESELLER_USERNAME = "test-user";
  process.env.OPENSRS_API_KEY = "test-api-key";

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(listResponse("", "0", "Query Failed"), {
      status: 200,
      headers: { "Content-Type": "text/xml" },
    }) as Response;

  try {
    const result = await getDomainTypeList("example.ca");

    assert.equal(result.isSuccess, false);
    assert.equal(result.responseText, "Query Failed");
    assert.deepEqual(result.domains, {});
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.OPENSRS_RESELLER_USERNAME;
    delete process.env.OPENSRS_API_KEY;
  }
});
