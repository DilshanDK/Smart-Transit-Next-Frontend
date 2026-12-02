"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/core/lib/api-client";
import { getApiErrorMessage } from "@/core/lib/transaction-utils";
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  Loader2,
  ExternalLink,
  Banknote,
  Zap,
  TrendingUp,
  Building2,
} from "lucide-react";

interface CompanyStats {
  dailyRevenue: number;
  activeDrivers: number;
  activeBuses: number;
  totalJourneys: number;
  pendingLedgerBalance: number;
  isOnboarded: boolean;
  stripeConnectAccountId?: string | null;
  bankName?: string | null;
  branchName?: string | null;
  accountNumber?: string | null;
  accountHolderName?: string | null;
  isBankVerified?: boolean;
}

interface CompanyPayout {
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
}

export default function CompanyStripeConnectPage() {
  const [stats, setStats] = useState<CompanyStats | null>(null);
  const [payouts, setPayouts] = useState<CompanyPayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingBank, setSavingBank] = useState(false);
  const [startingStripe, setStartingStripe] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [bankName, setBankName] = useState("");
  const [branchName, setBranchName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");

  const applyCompanyStats = (s: CompanyStats) => {
    setStats(s);
    setBankName(s.bankName || "");
    setBranchName(s.branchName || "");
    setAccountNumber(s.accountNumber || "");
    setAccountHolderName(s.accountHolderName || "");
  };

  const fetchSettlementData = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [statsRes, payoutsRes] = await Promise.all([
        apiClient.get("/company/stats"),
        apiClient.get("/company/payouts"),
      ]);
      if (statsRes.status === 200) {
        applyCompanyStats(statsRes.data as CompanyStats);
      }
      if (payoutsRes.status === 200) {
        setPayouts(payoutsRes.data || []);
      }
    } catch (err) {
      console.error("Failed to load company payout metrics", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get("/company/stats"),
      apiClient.get("/company/payouts"),
    ])
      .then(([statsRes, payoutsRes]) => {
        if (!active) return;
        if (statsRes.status === 200) {
          applyCompanyStats(statsRes.data as CompanyStats);
        }
        if (payoutsRes.status === 200) {
          setPayouts(payoutsRes.data || []);
        }
      })
      .catch((err) => {
        console.error("Failed to load company payout metrics", err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiClient.patch("/company/bank-details", {
        bankName,
        branchName,
        accountNumber,
        accountHolderName,
      });
      setStatusMsg(res.data?.message || "Bank details saved.");
      await fetchSettlementData(false);
    } catch (err: unknown) {
      setErrorMsg(getApiErrorMessage(err, "Failed to update bank details."));
    } finally {
      setSavingBank(false);
    }
  };

  const handleStripeOnboard = async () => {
    setStartingStripe(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.get("/payment/company/onboard");
      if (res.data?.url) {
        window.open(res.data.url, "_blank", "noopener,noreferrer");
      }
    } catch (err: unknown) {
      setErrorMsg(
        getApiErrorMessage(
          err,
          "Stripe Connect onboarding unavailable on current account. Use Sri Lanka Bank Settlement below.",
        ),
      );
    } finally {
      setStartingStripe(false);
    }
  };

  const pendingBalance = stats?.pendingLedgerBalance || 0;
  const netShare90 = Number((pendingBalance * 0.9).toFixed(2));
  const platformFee10 = Number((pendingBalance - netShare90).toFixed(2));
  const todayRevenue = stats?.dailyRevenue || 0;

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--color-on-surface)]">
            Settlements &amp; Payouts
          </h2>
          <p className="text-sm text-muted mt-1">
            Manage Sri Lanka bank settlement details (SLIPS/CEFTS), Stripe Connect status, and 90/10 payout history.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => fetchSettlementData(true)}
            disabled={loading}
            className="p-2.5 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)] text-muted hover:text-[var(--color-on-surface)] transition-all cursor-pointer"
            title="Refresh Balances"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          {stats?.isBankVerified ? (
            <span className="inline-flex items-center gap-1.5 py-1.5 px-3.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <ShieldCheck className="h-4 w-4" />
              Bank KYC Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 py-1.5 px-3.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <Clock className="h-4 w-4" />
              Bank KYC Pending
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1.5 py-1.5 px-3.5 rounded-full text-xs font-bold border ${
              stats?.isOnboarded
                ? "bg-sky-500/10 text-sky-500 border-sky-500/20"
                : "bg-neutral-500/10 text-muted border-[var(--color-outline-variant)]"
            }`}
          >
            <Zap className="h-4 w-4" />
            {stats?.isOnboarded ? "Stripe Onboarded" : "Stripe Not Linked"}
          </span>
        </div>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-500 flex gap-3 text-xs animate-fade-in">
          <CheckCircle2 className="h-4.5 w-4.5 shrink-0 mt-0.5" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-500 flex gap-3 text-xs animate-fade-in">
          <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5 space-y-2 border-emerald-500/30">
          <div className="flex justify-between items-center text-muted">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Gross Pending Ledger
            </span>
            <Banknote className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-mono font-bold text-emerald-500">
            LKR {pendingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[10px] text-muted block">
            Net 90%: LKR {netShare90.toFixed(2)} · Fee 10%: LKR {platformFee10.toFixed(2)}
          </span>
        </div>

        <div className="card p-5 space-y-2">
          <div className="flex justify-between items-center text-muted">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Today&apos;s Fare Revenue
            </span>
            <TrendingUp className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-mono font-bold text-[var(--color-on-surface)]">
            LKR {todayRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[10px] text-muted block">Deducted from passenger taps</span>
        </div>

        <div className="card p-5 space-y-2">
          <div className="flex justify-between items-center text-muted">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Auto-Settlement Cycle
            </span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-lg font-bold text-[var(--color-on-surface)]">
            Nightly at 00:00
          </p>
          <span className="text-[10px] text-muted block">
            Batched &amp; verified by Super Admin
          </span>
        </div>

        <div className="card p-5 space-y-2">
          <div className="flex justify-between items-center text-muted">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Payout Method
            </span>
            <Zap className="h-4 w-4 text-sky-500" />
          </div>
          <p className="text-lg font-bold text-sky-500">
            {stats?.isOnboarded ? "Stripe Connect" : "Bank SLIPS/CEFTS"}
          </p>
          <span className="text-[10px] text-muted block">90% Operator Share</span>
        </div>
      </div>

      {/* Corporate Bank Details + Stripe Express Onboarding */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 card p-6 md:p-8 space-y-5">
          <div className="flex items-center gap-3 border-b border-[var(--color-outline-variant)] pb-4">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Sri Lanka Bank Settlement Details</h3>
              <p className="text-xs text-muted">
                Used for nightly SLIPS/CEFTS settlement batches approved by Super Admin.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveBankDetails} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase text-muted">Bank Name</label>
              <input
                type="text"
                required
                placeholder="Commercial Bank / Sampath Bank"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)] text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase text-muted">Branch Name</label>
              <input
                type="text"
                required
                placeholder="Kandy City Branch"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)] text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase text-muted">Account Holder</label>
              <input
                type="text"
                required
                placeholder="City Transit Operators Pvt Ltd"
                value={accountHolderName}
                onChange={(e) => setAccountHolderName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)] text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase text-muted">Account Number</label>
              <input
                type="text"
                required
                placeholder="100023456789"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)] text-xs font-mono"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingBank}
                className="btn-primary px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {savingBank && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Bank Account
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-5 card p-6 md:p-8 space-y-5">
          <h4 className="text-sm font-bold uppercase tracking-wider">
            Optional: Stripe Connect Express
          </h4>
          <p className="text-xs text-muted leading-relaxed">
            For operators eligible for automated Stripe Connect transfers, launch onboarding below. Otherwise, nightly balances automatically route to the Sri Lanka SLIPS/CEFTS bank queue.
          </p>
          <div className="p-4 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)]/30 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted">Stripe Account:</span>
              <span className="font-mono font-bold">
                {stats?.stripeConnectAccountId || "Not created"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Settlement Share:</span>
              <span className="font-bold text-emerald-500">90% Net / 10% Platform Fee</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleStripeOnboard}
            disabled={startingStripe}
            className="w-full px-4 py-3 rounded-xl border border-[var(--color-outline-variant)] text-xs font-bold flex items-center justify-center gap-2 hover:bg-[var(--color-surface-variant)] cursor-pointer disabled:opacity-50"
          >
            {startingStripe ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
            {stats?.isOnboarded ? "Manage Stripe Express Onboarding" : "Connect Stripe Express Account"}
          </button>
        </div>
      </div>

      {/* Live Payout History */}
      <div className="card p-6 md:p-8 space-y-4">
        <h3 className="text-base font-bold">Settlement &amp; Payout History</h3>
        {payouts.length === 0 ? (
          <p className="text-xs text-muted py-6 text-center">
            No payouts recorded yet. Completed daily fares accumulate in Gross Pending Ledger until the nightly settlement batch runs.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[var(--color-outline-variant)] text-muted uppercase text-[10px]">
                <tr>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Gross</th>
                  <th className="py-2 pr-4">Platform Fee (10%)</th>
                  <th className="py-2 pr-4">Net Payout (90%)</th>
                  <th className="py-2 pr-4">Reference</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-outline-variant)]">
                {payouts.map((p) => (
                  <tr key={p._id}>
                    <td className="py-3 pr-4">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 pr-4 font-mono">{p.method}</td>
                    <td className="py-3 pr-4 font-mono">LKR {p.grossAmount.toFixed(2)}</td>
                    <td className="py-3 pr-4 font-mono text-muted">
                      LKR {p.platformCommission.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 font-mono font-bold text-emerald-500">
                      LKR {p.netPayoutAmount.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-muted">
                      {p.bankReferenceId || p.stripeTransferId || "Awaiting batch"}
                    </td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.status === "SETTLED"
                            ? "bg-emerald-500/10 text-emerald-500"
                            : "bg-amber-500/10 text-amber-500"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
