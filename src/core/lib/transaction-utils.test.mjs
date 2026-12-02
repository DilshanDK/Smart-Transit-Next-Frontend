import test from "node:test";
import assert from "node:assert/strict";
import {
  getTransactionAmount,
  getTransactionLabel,
  getTransactionStatusMeta,
} from "./transaction-utils.ts";

test("getTransactionLabel resolves PayHere, Stripe, Sandbox, and Journey labels", () => {
  const base = {
    _id: "tx-1",
    amount: 500,
    createdAt: "2026-12-01T21:20:00.000Z",
  };

  assert.equal(
    getTransactionLabel({
      ...base,
      type: "WALLET_TOPUP",
      paymentProvider: "PAYHERE",
      orderId: "STPH-123",
    }),
    "Top-Up (PayHere)",
  );

  assert.equal(
    getTransactionLabel({
      ...base,
      type: "WALLET_TOPUP",
      orderId: "STPH-999",
    }),
    "Top-Up (PayHere)",
  );

  assert.equal(
    getTransactionLabel({
      ...base,
      type: "WALLET_TOPUP",
      paymentProvider: "STRIPE",
      stripePaymentIntentId: "pi_abc",
    }),
    "Top-Up (Stripe)",
  );

  assert.equal(
    getTransactionLabel({
      ...base,
      type: "WALLET_TOPUP",
      stripePaymentIntentId: "sandbox_1700000000",
    }),
    "Top-Up (Sandbox)",
  );

  assert.equal(
    getTransactionLabel({
      ...base,
      type: "WALLET_TOPUP",
      paymentProvider: "SANDBOX",
    }),
    "Top-Up (Sandbox)",
  );

  assert.equal(
    getTransactionLabel({
      ...base,
      type: "JOURNEY_DEDUCTION",
    }),
    "Ride Ticket Charge",
  );
});

test("getTransactionStatusMeta distinguishes PENDING, FAILED, and SUCCEEDED", () => {
  const base = {
    _id: "tx-2",
    type: "WALLET_TOPUP",
    amount: 500,
    createdAt: "2026-12-01T21:20:00.000Z",
  };

  assert.deepEqual(getTransactionStatusMeta({ ...base, status: "PENDING" }), {
    status: "PENDING",
    isPending: true,
    isFailed: false,
    isSucceeded: false,
    badgeLabel: "Pending",
  });

  assert.deepEqual(getTransactionStatusMeta({ ...base, status: "FAILED" }), {
    status: "FAILED",
    isPending: false,
    isFailed: true,
    isSucceeded: false,
    badgeLabel: "Failed",
  });

  assert.deepEqual(getTransactionStatusMeta({ ...base }), {
    status: "SUCCEEDED",
    isPending: false,
    isFailed: false,
    isSucceeded: true,
    badgeLabel: null,
  });
});

test("getTransactionAmount parses numbers, strings, and $numberDecimal", () => {
  assert.equal(getTransactionAmount(500), 500);
  assert.equal(getTransactionAmount("1250.5"), 1250.5);
  assert.equal(getTransactionAmount({ $numberDecimal: "750.25" }), 750.25);
});
