"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/core/lib/api-client";
import { getApiErrorMessage } from "@/core/lib/transaction-utils";
import {
  ShieldCheck,
  Banknote,
  Download,
  RefreshCw,
  Send,
  CheckCircle2,
  AlertCircle,
  Building2,
  Loader2,
  Clock,
} from "lucide-react";

interface OverviewData {
  totalCompanies: number;
  totalDrivers: number;
  totalPassengers: number;
  completedTrips: number;
  totalGrossVolume: number;
  totalPlatformCommission: number;
  pendingBankPayoutsCount: number;
  pendingBankPayoutsAmount: number;
  flaggedJourneysCount: number;
}

interface PayoutItem {
  _id: string;
  method: "STRIPE_CONNECT" | "BANK_TRANSFER";
  status: "PENDING" | "SETTLED";
  grossAmount: number;
  platformCommission: number;
  netPayoutAmount: number;
  bankReferenceId?: string | null;
  stripeTransferId?: string | null;
  settledAt?: string | null;
  createdAt: string;
  company: {
    companyId: string;
    companyName: string;
    bankName?: string | null;
    branchName?: string | null;
    accountNumber?: string | null;
    accountHolderName?: string | null;
    isBankVerified: boolean;
  };
}

interface CompanyRow {
  _id: string;
  companyId: string;
  companyName: string;
  email: string;
  pendingLedgerBalance: number;
  isOnboarded: boolean;
  bankName?: string | null;
  branchName?: string | null;
  accountNumber?: string | null;
  accountHolderName?: string | null;
  isBankVerified: boolean;
}

interface AuditJourney {
  _id: string;
  routeId: string;
  status: string;
  startTimestamp: string;
  fareCalculated?: number | null;
  passenger?: { passengerId: string; fullName: string };
  driver?: { driverId: string; fullName: string };
}

export default function SuperAdminDashboardPage() {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [auditJourneys, setAuditJourneys] = useState<AuditJourney[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [settlingPayout, setSettlingPayout] = useState<PayoutItem | null>(null);
  const [bankRefInput, setBankRefInput] = useState("");

  const fetchAll = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [ovRes, payRes, coRes, audRes] = await Promise.all([
        apiClient.get("/admin/overview"),
        apiClient.get("/admin/payouts"),
        apiClient.get("/admin/companies"),
        apiClient.get("/admin/journeys/audit"),
      ]);
      setOverview(ovRes.data);
      setPayouts(payRes.data || []);
      setCompanies(coRes.data || []);
      setAuditJourneys(audRes.data || []);
    } catch (err: unknown) {
      setErrorMessage(
        getApiErrorMessage(err, "Failed to load Super Admin telemetry."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get("/admin/overview"),
      apiClient.get("/admin/payouts"),
      apiClient.get("/admin/companies"),
      apiClient.get("/admin/journeys/audit"),
    ])
      .then(([ovRes, payRes, coRes, audRes]) => {
        if (!active) return;
        setOverview(ovRes.data);
        setPayouts(payRes.data || []);
        setCompanies(coRes.data || []);
        setAuditJourneys(audRes.data || []);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMessage(
          getApiErrorMessage(err, "Failed to load Super Admin telemetry."),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTriggerHybridBatch = async () => {
    setBusyAction(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await apiClient.post("/admin/payouts/trigger");
      setStatusMessage(
        `Batch complete: ${res.data.processed ?? 0} processed (${res.data.stripeSettled ?? 0} Stripe, ${res.data.bankQueued ?? 0} Bank queued).`,
      );
      await fetchAll(false);
    } catch (err: unknown) {
      setErrorMessage(getApiErrorMessage(err, "Batch trigger failed."));
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportSlips = async () => {
    try {
      const res = await apiClient.get("/admin/payouts/export-slips", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.setAttribute(
        "download",
        `slips_cefts_batch_${new Date().toISOString().slice(0, 10)}.csv`,
      );
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {
      setErrorMessage("Failed to download SLIPS/CEFTS batch CSV.");
    }
  };

  const handleConfirmSettle = async () => {
    if (!settlingPayout || !bankRefInput.trim()) return;
    setBusyAction(true);
    setErrorMessage(null);
    try {
      await apiClient.post(`/admin/payouts/${settlingPayout._id}/settle`, {
        bankReferenceId: bankRefInput.trim(),
      });
      setStatusMessage(
        `Marked payout for ${settlingPayout.company.companyName} as SETTLED (${bankRefInput.trim()}).`,
      );
      setSettlingPayout(null);
      setBankRefInput("");
      await fetchAll(false);
    } catch (err: unknown) {
      setErrorMessage(getApiErrorMessage(err, "Failed to mark payout settled."));
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleBankVerified = async (company: CompanyRow) => {
    try {
      await apiClient.patch(`/admin/companies/${company._id}/verify-bank`, {
        isBankVerified: !company.isBankVerified,
      });
      await fetchAll(false);
    } catch (err: unknown) {
      setErrorMessage(
        getApiErrorMessage(err, "Failed to update bank verification."),
      );
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-on-surface)]">
            Super Admin Reconciliation & Settlements
          </h1>
          <p className="text-sm text-muted mt-1">
            Manage 90/10 commission splits, SLIPS/CEFTS bank batches, company KYC, and journey audits.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => fetchAll(true)}
            disabled={loading}
            className="p-2.5 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)] text-muted hover:text-[var(--color-on-surface)] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={handleExportSlips}
            className="px-4 py-2.5 rounded-xl border border-[var(--color-outline-variant)] text-xs font-bold flex items-center gap-2 hover:bg-[var(--color-surface-variant)] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export SLIPS/CEFTS CSV
          </button>
          <button
            onClick={handleTriggerHybridBatch}
            disabled={busyAction}
            className="btn-primary px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {busyAction ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Run Nightly Payout Batch
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-500 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
            Gross Fare Volume
          </span>
          <p className="text-2xl font-mono font-bold text-[var(--color-on-surface)]">
            LKR {(overview?.totalGrossVolume ?? 0).toFixed(2)}
          </p>
          <span className="text-[10px] text-muted">
            {overview?.completedTrips ?? 0} completed trips
          </span>
        </div>
        <div className="card p-5 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
            Platform Commission (10%)
          </span>
          <p className="text-2xl font-mono font-bold text-emerald-500">
            LKR {(overview?.totalPlatformCommission ?? 0).toFixed(2)}
          </p>
          <span className="text-[10px] text-muted">
            Retained across all payouts
          </span>
        </div>
        <div className="card p-5 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
            Pending Bank Transfers
          </span>
          <p className="text-2xl font-mono font-bold text-amber-500">
            LKR {(overview?.pendingBankPayoutsAmount ?? 0).toFixed(2)}
          </p>
          <span className="text-[10px] text-muted">
            {overview?.pendingBankPayoutsCount ?? 0} SLIPS batches awaiting dispatch
          </span>
        </div>
        <div className="card p-5 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
            Flagged / Active Journeys
          </span>
          <p className="text-2xl font-mono font-bold text-[var(--color-on-surface)]">
            {overview?.flaggedJourneysCount ?? 0}
          </p>
          <span className="text-[10px] text-muted">
            {overview?.totalCompanies ?? 0} companies · {overview?.totalDrivers ?? 0} drivers
          </span>
        </div>
      </div>

      {/* Payout Settlement Queue */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Banknote className="h-5 w-5 text-emerald-500" />
          <h2 className="text-base font-bold">Payout Settlement Queue</h2>
        </div>
        {payouts.length === 0 ? (
          <p className="text-xs text-muted py-6 text-center">
            No payout batches generated yet. Click &quot;Run Nightly Payout Batch&quot; when companies have pending balances.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[var(--color-outline-variant)] text-muted uppercase text-[10px]">
                <tr>
                  <th className="py-2 pr-4">Company</th>
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Gross</th>
                  <th className="py-2 pr-4">Fee (10%)</th>
                  <th className="py-2 pr-4">Net (90%)</th>
                  <th className="py-2 pr-4">Status / Ref</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-outline-variant)]">
                {payouts.map((p) => (
                  <tr key={p._id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold text-[var(--color-on-surface)]">
                        {p.company.companyName}
                      </p>
                      <p className="text-[10px] text-muted">
                        {p.company.bankName
                          ? `${p.company.bankName} · ${p.company.accountNumber || ""}`
                          : p.company.companyId}
                      </p>
                    </td>
                    <td className="py-3 pr-4 font-mono">{p.method}</td>
                    <td className="py-3 pr-4 font-mono">LKR {p.grossAmount.toFixed(2)}</td>
                    <td className="py-3 pr-4 font-mono text-muted">LKR {p.platformCommission.toFixed(2)}</td>
                    <td className="py-3 pr-4 font-mono font-bold text-emerald-500">
                      LKR {p.netPayoutAmount.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.status === "SETTLED"
                            ? "bg-emerald-500/10 text-emerald-500"
                            : "bg-amber-500/10 text-amber-500"
                        }`}
                      >
                        {p.status}
                      </span>
                      {(p.bankReferenceId || p.stripeTransferId) && (
                        <p className="text-[10px] font-mono text-muted mt-1">
                          {p.bankReferenceId || p.stripeTransferId}
                        </p>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {p.status === "PENDING" && (
                        <button
                          onClick={() => {
                            setSettlingPayout(p);
                            setBankRefInput("");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Mark Settled
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Company Bank / Stripe KYC Table */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-indigo-500" />
          <h2 className="text-base font-bold">Company Bank &amp; KYC Verification</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[var(--color-outline-variant)] text-muted uppercase text-[10px]">
              <tr>
                <th className="py-2 pr-4">Company</th>
                <th className="py-2 pr-4">Pending Balance</th>
                <th className="py-2 pr-4">Bank Details</th>
                <th className="py-2 pr-4">Stripe / Bank KYC</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-outline-variant)]">
              {companies.map((c) => (
                <tr key={c._id}>
                  <td className="py-3 pr-4">
                    <p className="font-bold">{c.companyName}</p>
                    <p className="text-[10px] text-muted">{c.email}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono font-bold">
                    LKR {c.pendingLedgerBalance.toFixed(2)}
                  </td>
                  <td className="py-3 pr-4 text-[11px]">
                    {c.bankName ? (
                      <span>
                        {c.bankName} ({c.branchName}) — {c.accountNumber}
                      </span>
                    ) : (
                      <span className="text-muted">Not submitted</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 space-x-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        c.isBankVerified
                          ? "bg-emerald-500/10 text-emerald-500"
                          : "bg-amber-500/10 text-amber-500"
                      }`}
                    >
                      {c.isBankVerified ? "Bank Verified" : "Unverified"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        c.isOnboarded
                          ? "bg-sky-500/10 text-sky-500"
                          : "bg-neutral-500/10 text-muted"
                      }`}
                    >
                      {c.isOnboarded ? "Stripe Ready" : "No Stripe"}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => handleToggleBankVerified(c)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--color-outline-variant)] text-[11px] font-bold hover:bg-[var(--color-surface-variant)] cursor-pointer"
                    >
                      {c.isBankVerified ? "Revoke Bank" : "Verify Bank"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Journeys */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-amber-500" />
          <h2 className="text-base font-bold">Disputed / Incomplete Journey Audit</h2>
        </div>
        {auditJourneys.length === 0 ? (
          <p className="text-xs text-muted py-4">No failed or unclosed journeys found.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {auditJourneys.map((j) => (
              <div
                key={j._id}
                className="flex items-center justify-between p-3 rounded-xl border border-[var(--color-outline-variant)] text-xs"
              >
                <div>
                  <span className="font-bold">Route {j.routeId}</span> ·{" "}
                  <span className="text-muted">
                    {j.passenger?.fullName || j.passenger?.passengerId || "Passenger"} (Driver:{" "}
                    {j.driver?.fullName || "Unknown"})
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-500">
                  {j.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Settle Modal */}
      {settlingPayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-500" />
              <h3 className="text-base font-bold">Confirm SLIPS / CEFTS Settlement</h3>
            </div>
            <p className="text-xs text-muted">
              Marking <strong>LKR {settlingPayout.netPayoutAmount.toFixed(2)}</strong> settled for{" "}
              <strong>{settlingPayout.company.companyName}</strong>.
            </p>
            <input
              type="text"
              placeholder="Enter Bank Reference ID (e.g. SLIPS-20261202-01)"
              value={bankRefInput}
              onChange={(e) => setBankRefInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)] text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSettlingPayout(null)}
                className="px-4 py-2 rounded-xl border border-[var(--color-outline-variant)] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSettle}
                disabled={busyAction || !bankRefInput.trim()}
                className="btn-primary px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Confirm Settled
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
