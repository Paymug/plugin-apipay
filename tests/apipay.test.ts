import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { WebhookSignatureError, type PaymentProviderContext } from "@paymug/plugin-sdk";
import apipay from "../src/index";

const calls: Array<{ url: string; init?: RequestInit }> = [];
const context: PaymentProviderContext = {
  mode: "sandbox",
  env: {
    APIPAY_SANDBOX_WEBHOOK_SECRET: "fake-webhook-secret",
    APIPAY_SANDBOX_ACCESS_KEY: "fake-access",
    APIPAY_SANDBOX_SECRET_KEY: "fake-secret",
  },
  fetch: async (url, init) => {
    calls.push({ url, init });
    return Response.json(
      url.includes("/banks")
        ? { data: { message: [{ publicId: "bank_1", accountNumber: "0123456789" }] } }
        : { data: { qrUrl: "https://app.apipay.vn/qr/1.png", content: "PMABCDEFGH" } },
    );
  },
};

const settings = {
  bankName: "MB Bank",
  accountNumber: "0123 456 789",
  accountHolder: "SELLER",
};

const event = {
  event: "transaction.in",
  data: { transactionId: "tx_1", amount: "50000", type: "IN", content: "PMABCDEFGH thanks" },
};

const request = (body: unknown, secret = "fake-webhook-secret") => {
  const text = JSON.stringify(body);
  return new Request("https://store.example.test/hook", {
    method: "POST",
    headers: { "apipay-signature": createHmac("sha256", secret).update(text).digest("hex") },
    body: text,
  });
};

test("transfer details and which totals are accepted", () => {
  assert.deepEqual(apipay.transfer!.details(settings), [
    { label: "Bank", value: "MB Bank" },
    { label: "Account number", value: "0123 456 789" },
    { label: "Account holder", value: "SELLER" },
  ]);
  const unavailable = apipay.transfer!.unavailable!;
  assert.equal(unavailable(settings, { amount: 5_000_000, currency: "VND" }), undefined);
  assert.match(unavailable(settings, { amount: 5_000_000, currency: "USD" })!, /only supports VND/);
  assert.match(unavailable(settings, { amount: 5_000_050, currency: "VND" })!, /whole VND/);
});

test("the QR code holds the amount and reference", async () => {
  const qr = await apipay.transfer!.qrCode!(context, settings, {
    amount: 5_000_000,
    currency: "VND",
    reference: "PMABCDEFGH",
  });
  assert.equal(qr, "https://app.apipay.vn/qr/1.png");
  assert.equal(calls[1].url, "https://app.apipay.vn/v1/client/payment-requests");
  assert.deepEqual(JSON.parse(calls[1].init?.body as string), {
    bankPublicId: "bank_1",
    amount: "50000",
    content: "PMABCDEFGH",
  });
});

test("money in with a right signature is read", async () => {
  assert.deepEqual(await apipay.parseWebhook(context, request(event)), {
    type: "transfer",
    paymentId: "tx_1",
    amount: 5_000_000,
    currency: "VND",
    reference: "PMABCDEFGH thanks",
  });
});

test("a wrong signature is refused", async () => {
  await assert.rejects(
    apipay.parseWebhook(context, request(event, "wrong-secret")),
    WebhookSignatureError,
  );
  const unsigned = new Request("https://store.example.test/hook", {
    method: "POST",
    body: JSON.stringify(event),
  });
  await assert.rejects(apipay.parseWebhook(context, unsigned), WebhookSignatureError);
});

test("events that must not pay an order are ignored", async () => {
  for (const body of [
    { ...event, event: "payment_request.completed" },
    { ...event, data: { ...event.data, type: "OUT" } },
    { ...event, data: { ...event.data, connectedAccount: {} } },
  ]) {
    assert.equal(await apipay.parseWebhook(context, request(body)), null);
  }
  const live = {
    ...context,
    mode: "live" as const,
    env: { APIPAY_LIVE_WEBHOOK_SECRET: "fake-webhook-secret" },
  };
  assert.equal(await apipay.parseWebhook(live, request({ ...event, sandbox: true })), null);
});
