// app/(admin)/clients/installments.tsx
import clsx from "clsx";
import * as Print from "expo-print";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { Check, Edit2, Plus, Printer, Trash2 } from "lucide-react-native";
import React from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import DatePickerModal from "@/components/admin/DatePickerModal";
import SectionTitle from "@/components/admin/SectionTitle";
import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import { CustomTextInput } from "@/components/ui/CustomInput";
import { showError, showSuccess } from "@/components/ui/toast";
import {
    makeSelectClientById,
    selectClientDetailLoading,
    selectClientFilters,
} from "@/redux/client/client.selectors";
import {
    deleteClient,
    fetchClientById,
    fetchClients,
} from "@/redux/client/client.thunks";
import {
    selectAdding,
    selectAmountPaid,
    selectClientId,
    selectDerivedRemaining,
    selectInstallmentsError,
    selectInstallmentsErrorDetail,
    selectLastAdd,
    selectRows,
    selectTotalAmount,
} from "@/redux/installments/installments.selectors";
import {
    clearError,
    removeRow as removeRowAction,
    setAmountPaid,
    setClientId,
    setRows,
    setTotalAmount,
    updateRow as updateRowAction,
} from "@/redux/installments/installments.slice";
import {
    addClientInstallments,
    deleteClientInstallment,
} from "@/redux/installments/installments.thunks";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

import logoIcon from "@/assets/images/logo-icon.png";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";

const PRIMARY = "#4C5FAB";
const BG_INPUT = "#F7F9FC";

const ENGAGEMENT_BADGES: Record<string, string> = {
    BWE: "bg-amber-500",
    "Inner Circle": "bg-violet-500",
    Consulting: "bg-emerald-500",
    Partnerships: "bg-rose-500",
    Retreat: "bg-cyan-500",
};

function getEngagementBadge(e?: string) {
    return ENGAGEMENT_BADGES[e || ""] || "bg-[#4C5FAB]";
}

/* ====== Customize these for your brand ====== */
const COMPANY_NAME = "Hexavia"; // header: "Hexavia Invoice"
const ACCOUNT_DETAILS = {
    accountName: "Hexavia Consulting",
    accountNumber: "8035202891",
    bankName: "Moniepoint Microfinance Bank",
};
const PROOF_INSTRUCTION =
    "After payment, please upload or attach your proof of payment (POP) for verification. Thank you.";
/* ============================================ */

type PlanRow = {
    amount: string;
    due: string;
    paymentId?: string;
    isPaid?: boolean;
    _localId?: string;
};

type DocumentMode = "invoice" | "receipt";

const makeLocalRowId = () =>
    `row_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

const withLocalRowId = (row: PlanRow): PlanRow => ({
    ...row,
    _localId: row._localId || makeLocalRowId(),
});

const N = (v: number | string) => {
    const n =
        typeof v === "string" ? Number(String(v).replace(/[^\d]/g, "")) : v;
    if (!Number.isFinite(n)) return "₦ 0";
    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 0,
    }).format(n);
};

function toISO(d: string) {
    if (!d) return new Date().toISOString();
    const trimmed = d.trim();
    const m = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
        const dd = m[1].padStart(2, "0");
        const mm = m[2].padStart(2, "0");
        const yyyy = m[3];
        return `${yyyy}-${mm}-${dd}`;
    }
    const parsed = parseDueDate(trimmed);
    return parsed.toISOString();
}
function fmtDMY(d: Date) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
}

function parseDueDate(dueStr?: string): Date {
    if (!dueStr) return new Date();
    const trimmed = String(dueStr).trim();
    const dmy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmy) {
        const d = new Date(+dmy[3], +dmy[2] - 1, +dmy[1]);
        if (!Number.isNaN(d.getTime())) return d;
    }
    const ymd = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (ymd) {
        const d = new Date(+ymd[1], +ymd[2] - 1, +ymd[3]);
        if (!Number.isNaN(d.getTime())) return d;
    }
    const fallback = new Date(trimmed);
    return !Number.isNaN(fallback.getTime()) ? fallback : new Date();
}

function slugFileName(s: string) {
    return (s || "invoice")
        .trim()
        .replace(/\s+/g, "_")
        .replace(/[^\w\-]+/g, "")
        .slice(0, 80);
}

function makeFriendlyFileName(s: string) {
    return (s || "Hexavia")
        .trim()
        .replace(/[\\/:*?"<>|]+/g, "")
        .replace(/\s+/g, " ")
        .replace(/\s+/g, " ")
        .slice(0, 120);
}

function ordinalWord(index: number) {
    const ordinals = [
        "First",
        "Second",
        "Third",
        "Fourth",
        "Fifth",
        "Sixth",
        "Seventh",
        "Eighth",
        "Ninth",
        "Tenth",
    ];
    return ordinals[index] || `${index + 1}th`;
}

function yyyymmdd(d = new Date()) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

const formatWithCommas = (digits: string | number) => {
    if (!digits && digits !== 0) return "";
    const clean = String(digits).replace(/[^\d]/g, "");
    if (!clean) return "";
    return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

const AmountInput = ({
    value,
    onChange,
    editable = true,
}: {
    value: string;
    onChange: (t: string) => void;
    editable?: boolean;
}) => {
    const rawValue = (value ?? "").toString().replace(/[^\d]/g, "");
    const displayValue = formatWithCommas(rawValue);

    return (
        <View className="h-12 rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-3.5 flex-row items-center">
            <Text className="font-kumbhBold text-[#6B7280] dark:text-slate-400 text-sm mr-1.5">
                ₦
            </Text>
            <CustomTextInput
                editable={editable}
                value={displayValue}
                onChangeText={(text) => {
                    let digits = text.replace(/[^\d]/g, "");
                    if (
                        text.length < displayValue.length &&
                        digits === rawValue &&
                        digits.length > 0
                    ) {
                        digits = digits.slice(0, -1);
                    }
                    onChange(digits);
                }}
                placeholder="5,000"
                keyboardType="numeric"
                className="h-full flex-1"
            />
        </View>
    );
};

/* ---------- invoice / receipt HTML (shared format) ---------- */
function htmlForDocument(payload: {
    mode: DocumentMode;
    logoDataUrl?: string | null;
    companyName: string;
    clientName: string;
    projectName: string;
    engagement: string;
    rows: PlanRow[];
    total: string | number;
    account: { accountName: string; accountNumber: string; bankName: string };
    proofInstruction?: string;
}) {
    const {
        mode,
        logoDataUrl,
        companyName,
        clientName,
        projectName,
        engagement,
        rows,
        total,
        account,
        proofInstruction,
    } = payload;

    const documentTitle = mode === "receipt" ? "Receipt" : "Invoice";
    const documentChip =
        mode === "receipt" ? "PAID INSTALLMENTS" : "INSTALLMENT PLAN";
    const documentFooter = `${companyName} ${documentTitle}`;

    const bodyRows = rows.length
        ? rows
              .map((r, i) => {
                  const amountNum = Number(
                      String(r.amount).replace(/[^\d]/g, ""),
                  );
                  return `<tr>
            <td>${i + 1}</td>
            <td>${r.due || ""}</td>
            <td style="text-align:right">${N(amountNum)}</td>
            <td>${r.isPaid ? `<span class="pill ok">Paid</span>` : `<span class="pill warn">Not Paid</span>`}</td>
          </tr>`;
              })
              .join("")
        : `<tr><td colspan="4">No installments added.</td></tr>`;

    const showPaymentSections = mode === "invoice";

    const logoMarkup = logoDataUrl
        ? `<img src="${logoDataUrl}" class="logo" alt="${companyName} logo" />`
        : `<div class="logo fallback">${(companyName || "C").slice(0, 1)}</div>`;

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${companyName} ${documentTitle}</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Inter, "Helvetica Neue", Arial, sans-serif; color:#0f172a; background:#eef2ff; }
  .page { padding: 28px 20px 40px; }
  .sheet { max-width: 980px; margin: 0 auto; background:#fff; border-radius: 26px; padding: 26px; box-shadow: 0 25px 60px rgba(15, 23, 42, 0.14); }
  .topbar { display:flex; align-items:flex-start; justify-content:space-between; gap: 18px; }
  .brand { display:flex; align-items:center; gap: 12px; }
  .logo { width: 54px; height: 54px; border-radius: 16px; background:#111827; padding: 8px; object-fit: contain; }
  .logo.fallback { display:flex; align-items:center; justify-content:center; color:#fff; font-weight:800; letter-spacing:0.08em; }
  .title { display:flex; flex-direction:column; gap: 2px; }
  .company { font-size: 18px; font-weight: 800; letter-spacing: 0.2px; }
  .inv { font-size: 26px; font-weight: 800; margin-top: 2px; }
  .muted { color:#64748b; font-size: 12px; }
  .chip { padding: 7px 12px; border-radius: 999px; background:#eef2ff; color:#312e81; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; display:inline-block; }
  .meta { margin-top: 18px; display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 18px; font-size: 13px; color:#334155; }
  .meta strong { color:#0f172a; }
  .divider { height: 1px; background:#e5e7eb; margin: 18px 0; }
  table { width:100%; border-collapse: collapse; margin-top: 14px; overflow:hidden; border-radius: 16px; border: 1px solid #e5e7eb; }
  thead { background:#0f172a; color:#fff; }
  th { padding: 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; text-align:left; }
  td { padding: 12px; border-top: 1px solid #e5e7eb; font-size: 12px; color:#0f172a; vertical-align: top; }
  tbody tr:nth-child(odd) { background:#f8fafc; }
  .right { text-align:right; }
  .pill { display:inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background:#f1f5f9; color:#334155; }
  .pill.ok { background:#e8fff3; color:#047857; }
  .pill.warn { background:#fff7ed; color:#c2410c; }
  .totals { margin-top: 16px; display:flex; justify-content:flex-end; }
  .totalCard { width: 280px; border: 1px solid #e5e7eb; border-radius: 18px; padding: 14px; background:#f8fafc; }
  .totalLabel { font-size: 12px; color:#64748b; letter-spacing: 0.08em; text-transform: uppercase; font-weight: 700; }
  .totalValue { margin-top: 6px; font-size: 22px; font-weight: 900; text-align:right; }
  .payGrid { margin-top: 14px; display:grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .card { border:1px solid #e5e7eb; border-radius: 18px; padding: 14px; background:#fff; }
  .card h3 { margin:0 0 8px; font-size: 14px; }
  .kv { font-size: 13px; color:#334155; line-height: 1.6; }
  .footnote { margin-top: 10px; font-size: 12px; color:#334155; }
  .footer { margin-top: 18px; font-size: 11px; color:#64748b; letter-spacing:0.08em; text-align:right; }
</style>
</head>
<body>
  <div class="page">
    <div class="sheet">

      <div class="topbar">
        <div class="brand">
          ${logoMarkup}
          <div class="title">
            <div class="company">${companyName}</div>
            <div class="inv">${documentTitle}</div>
            <div class="muted">Generated: ${fmtDMY(new Date())}</div>
          </div>
        </div>
        <div style="text-align:right">
          <div class="chip">${documentChip}</div>
        </div>
      </div>

      <div class="meta">
        <div><strong>Client:</strong> ${clientName || "—"}</div>
        <div><strong>Engagement:</strong> ${engagement || "—"}</div>
        <div><strong>Project:</strong> ${projectName || "—"}</div>
        <div><strong>Reference:</strong> ${companyName}</div>
      </div>

      <div class="divider"></div>

      <table>
        <thead>
          <tr>
            <th style="width:44px">#</th>
            <th>Due Date</th>
            <th class="right">Amount</th>
            <th style="width:120px">Status</th>
          </tr>
        </thead>
        <tbody>
          ${bodyRows}
        </tbody>
      </table>

      <div class="totals">
        <div class="totalCard">
          <div class="totalLabel">Total</div>
          <div class="totalValue">${N(total)}</div>
        </div>
      </div>

            ${
                showPaymentSections
                    ? `<div class="payGrid">
                <div class="card">
                    <h3>Payment Details</h3>
                    <div class="kv"><strong>Account Name:</strong> ${account.accountName}</div>
                    <div class="kv"><strong>Account Number:</strong> ${account.accountNumber}</div>
                    <div class="kv"><strong>Bank:</strong> ${account.bankName}</div>
                </div>

                <div class="card">
                    <h3>Proof of Payment</h3>
                    <div class="kv">${proofInstruction || ""}</div>
                </div>
            </div>`
                    : ""
            }

      <div class="footer">${documentFooter}</div>
    </div>
  </div>
</body>
</html>`;
}

function sumRows(rows: PlanRow[]) {
    return rows.reduce((sum, row) => {
        const amount = Number(String(row.amount).replace(/[^\d]/g, ""));
        return sum + (Number.isFinite(amount) ? amount : 0);
    }, 0);
}

export default function ClientInstallments() {
    const router = useRouter();
    const dispatch = useAppDispatch();
    const params = useLocalSearchParams<{
        clientId?: string;
    }>();
    const incomingClientId = params?.clientId ? String(params.clientId) : "";
    const [logoDataUrl, setLogoDataUrl] = React.useState<string | null>(null);
    const [isSaving, setIsSaving] = React.useState(false);

    const rows = useAppSelector(selectRows);
    const totalAmount = useAppSelector(selectTotalAmount);
    const amountPaid = useAppSelector(selectAmountPaid);
    const remaining = useAppSelector(selectDerivedRemaining);
    const adding = useAppSelector(selectAdding);
    const error = useAppSelector(selectInstallmentsError);
    const errorDetail = useAppSelector(selectInstallmentsErrorDetail);
    const clientId = useAppSelector(selectClientId);
    const lastAdd = useAppSelector(selectLastAdd);

    const selectClient = React.useMemo(
        () => (clientId ? makeSelectClientById(clientId) : () => null),
        [clientId],
    );
    const client = useAppSelector(selectClient);
    const loadingClient = useAppSelector(selectClientDetailLoading);
    const clientFilters = useAppSelector(selectClientFilters);

    const [name, setName] = React.useState("");
    const [project, setProject] = React.useState("");
    const [engagement, setEngagement] = React.useState("");

    const [dateIdx, setDateIdx] = React.useState<number | null>(null);
    const [pickerDate, setPickerDate] = React.useState<Date>(new Date());
    const hydratedClientRef = React.useRef<string | null>(null);
    const initialPersistedByIdRef = React.useRef<
        Record<string, { amount: string; due: string; isPaid: boolean }>
    >({});

    React.useEffect(() => {
        let active = true;

        (async () => {
            try {
                const asset = Asset.fromModule(logoIcon);
                await asset.downloadAsync();
                const uri = asset.localUri ?? asset.uri;
                if (!uri || !active) return;

                const base64 = await FileSystem.readAsStringAsync(uri, {
                    encoding: "base64",
                });

                if (active) {
                    setLogoDataUrl(
                        base64 ? `data:image/png;base64,${base64}` : null,
                    );
                }
            } catch (e) {
                console.warn("Unable to inline invoice logo", e);
            }
        })();

        return () => {
            active = false;
        };
    }, []);

    React.useEffect(() => {
        if (!incomingClientId) {
            showError("Client ID is required");
            router.back();
            return;
        }
        hydratedClientRef.current = null;
        dispatch(setClientId(incomingClientId));
        dispatch(fetchClientById(incomingClientId));
    }, [incomingClientId, dispatch]);

    React.useEffect(() => {
        if (!client) return;

        const currentClientId = String((client as any)?._id || "");
        if (currentClientId && hydratedClientRef.current === currentClientId) {
            return;
        }

        setName(client.name ?? "");
        setProject(client.projectName ?? "");
        setEngagement(client.engagement ?? "");
        dispatch(setTotalAmount(String(client.payableAmount ?? 0)));

        const existing = Array.isArray((client as any).installmentalPayment)
            ? (client as any).installmentalPayment
            : [];

        const mapped: PlanRow[] = existing
            .map((p: any) => {
                const amount = String(Number(p?.amount ?? 0) || 0);
                const d = p?.date ? new Date(p.date) : null;
                const due = d && !Number.isNaN(d.getTime()) ? fmtDMY(d) : "";
                const paymentId = p?._id ? String(p._id) : undefined;
                const isPaid = p?.isPaid !== false;
                return withLocalRowId({
                    amount,
                    due,
                    paymentId,
                    isPaid,
                });
            })
            .filter((r: PlanRow) => r.amount !== "0" || r.due || r.paymentId);

        initialPersistedByIdRef.current = mapped.reduce(
            (acc, r) => {
                if (r.paymentId) {
                    acc[r.paymentId] = {
                        amount: r.amount,
                        due: r.due,
                        isPaid: r.isPaid ?? false,
                    };
                }
                return acc;
            },
            {} as Record<
                string,
                { amount: string; due: string; isPaid: boolean }
            >,
        );

        dispatch(
            setRows(
                mapped.length
                    ? mapped
                    : [withLocalRowId({ amount: "", due: "", isPaid: false })],
            ),
        );

        const totalPaidFromSummary = Number(
            (client as any)?.paymentSummary?.totalPaid,
        );
        const totalPaidFromRows = existing.reduce(
            (sum: number, p: any) => sum + Number(p?.amount || 0),
            0,
        );

        const totalPaid = Number.isFinite(totalPaidFromSummary)
            ? totalPaidFromSummary
            : totalPaidFromRows;
        dispatch(setAmountPaid(String(totalPaid)));

        hydratedClientRef.current = currentClientId || null;
    }, [client]);

    React.useEffect(() => {
        if (!error) return;
        const extra =
            errorDetail?.excess != null
                ? ` • Excess: ${N(errorDetail.excess)}`
                : "";
        showError((error || "Action failed") + extra);
        dispatch(clearError());
    }, [error, errorDetail]);

    React.useEffect(() => {
        if (!lastAdd) return;
        dispatch(setAmountPaid(String(lastAdd.totalPaid ?? 0)));
        showSuccess(
            `Installments saved. Paid: ${N(lastAdd.totalPaid ?? 0)} • Remaining: ${N(
                lastAdd.remainingBalance ?? 0,
            )}`,
        );
    }, [lastAdd]);

    const hasChangesToSave = React.useMemo(() => {
        const filledRows = rows.filter((r) => r.amount || r.due);
        if (filledRows.length === 0) return false;

        const changedPersisted = filledRows.filter((r) => {
            if (!r.paymentId) return false;
            const prev = initialPersistedByIdRef.current[r.paymentId];
            if (!prev) return true;
            return (
                prev.amount !== r.amount ||
                prev.due !== r.due ||
                prev.isPaid !== (r.isPaid ?? false)
            );
        });

        const brandNew = filledRows.filter((r) => !r.paymentId);
        return changedPersisted.length > 0 || brandNew.length > 0;
    }, [rows]);

    const updateRow = (idx: number, patch: Partial<PlanRow>) => {
        const cleaned = { ...patch };
        if (patch.amount !== undefined) {
            cleaned.amount = String(patch.amount).replace(/[^\d]/g, "");
        }
        dispatch(updateRowAction({ index: idx, patch: cleaned }));
    };

    const togglePaid = (idx: number) => {
        const row = rows[idx];
        if (!row) return;
        updateRow(idx, { isPaid: !(row.isPaid ?? false) });
    };

    const handleAmountChange = (idx: number, value: string) => {
        const cleaned = value.replace(/[^\d]/g, "");
        updateRow(idx, { amount: cleaned });
    };
    const addRow = () =>
        dispatch(
            setRows([
                ...rows,
                withLocalRowId({ amount: "", due: "", isPaid: false }),
            ]),
        );

    const deleteRow = async (idx: number, paymentId?: string) => {
        if (!paymentId) {
            dispatch(removeRowAction(idx));
            return;
        }
        if (!clientId) {
            showError("Client not ready yet.");
            return;
        }

        Alert.alert("Delete payment", "Remove this recorded payment?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        const res = await dispatch(
                            deleteClientInstallment({ clientId, paymentId }),
                        ).unwrap();

                        dispatch(
                            setAmountPaid(String(res.data?.totalPaid ?? 0)),
                        );

                        const filtered = rows.filter(
                            (r) => r.paymentId !== paymentId,
                        );
                        dispatch(setRows(filtered));

                        showSuccess(
                            `Payment deleted. Paid: ${N(res.data?.totalPaid ?? 0)} • Remaining: ${N(
                                res.data?.remainingBalance ?? 0,
                            )}`,
                        );
                    } catch (e: any) {
                        showError(e?.message || "Failed to delete payment");
                    }
                },
            },
        ]);
    };

    const handleSave = async () => {
        if (!clientId) {
            showError("Client not ready yet.");
            return;
        }

        const filledRows = rows.filter((r) => r.amount || r.due);
        if (filledRows.length === 0) {
            showError("Add at least one installment row.");
            return;
        }

        const incompleteRows = filledRows.filter((r) => !r.amount || !r.due);
        if (incompleteRows.length > 0) {
            showError("Complete the amount and due date for each added row.");
            return;
        }

        const validRows = filledRows;

        const changedPersisted = validRows.filter((r) => {
            if (!r.paymentId) return false;
            const prev = initialPersistedByIdRef.current[r.paymentId];
            if (!prev) return true;
            return (
                prev.amount !== r.amount ||
                prev.due !== r.due ||
                prev.isPaid !== (r.isPaid ?? false)
            );
        });

        const brandNew = validRows.filter((r) => !r.paymentId);

        const paymentsToAdd = [...brandNew, ...changedPersisted].map((r) => ({
            amount: Number(r.amount),
            date: toISO(r.due),
            isPaid: r.isPaid ?? false,
        }));

        if (paymentsToAdd.length === 0) {
            showError("No changes to save.");
            return;
        }

        setIsSaving(true);

        try {
            for (const r of changedPersisted) {
                if (!r.paymentId) continue;
                await dispatch(
                    deleteClientInstallment({
                        clientId,
                        paymentId: r.paymentId,
                    }),
                ).unwrap();
            }

            await dispatch(
                addClientInstallments({ clientId, payments: paymentsToAdd }),
            ).unwrap();

            hydratedClientRef.current = null;
            dispatch(fetchClientById(clientId));
            dispatch(fetchClients(clientFilters));
        } catch (e: any) {
            showError(e?.message || "Failed to save installments");
        } finally {
            setIsSaving(false);
        }
    };

    const paidRows = rows.filter((row) => row.isPaid ?? false);
    const unpaidRows = rows.filter(
        (row) => !(row.isPaid ?? false) && (row.amount || row.due),
    );

    /* ---------- Generate invoice / receipts (PDF) ---------- */
    const onBuildDocument = async (
        mode: DocumentMode,
        rowsToPrint: PlanRow[],
        dialogTitle: string,
    ) => {
        try {
            let rowsToUse = rowsToPrint;

            if (rowsToPrint.length === 0) {
                if (mode === "receipt") {
                    showError(
                        "There are no paid installments to generate receipts for.",
                    );
                    return;
                }

                // For invoice mode: if there are no unpaid installment rows selected,
                // but the outstanding remaining is greater than zero, generate an
                // invoice for the outstanding amount instead of aborting.
                const outstanding = Number(remaining || 0);
                if (Number.isFinite(outstanding) && outstanding > 0) {
                    rowsToUse = [
                        withLocalRowId({
                            amount: String(Math.round(outstanding)),
                            due: fmtDMY(new Date()),
                            isPaid: false,
                        }),
                    ];
                } else {
                    showError(
                        "There are no unpaid installments to generate an invoice for.",
                    );
                    return;
                }
            }

            const html = htmlForDocument({
                mode,
                logoDataUrl,
                companyName: COMPANY_NAME,
                clientName: name,
                projectName: project,
                engagement: engagement,
                rows: rowsToUse,
                total: sumRows(rowsToUse),
                account: {
                    accountName: ACCOUNT_DETAILS.accountName,
                    accountNumber: ACCOUNT_DETAILS.accountNumber,
                    bankName: ACCOUNT_DETAILS.bankName,
                },
                proofInstruction: PROOF_INSTRUCTION,
            });

            const fileTitle = mode === "receipt" ? "Receipt" : "Invoice";
            const filename = `${makeFriendlyFileName(COMPANY_NAME)} ${makeFriendlyFileName(
                project || "Company",
            )} ${fileTitle}.pdf`;

            const result = await Print.printToFileAsync({
                html,
                base64: Platform.OS === "web",
            });

            let shareUri = result.uri;

            if (Platform.OS !== "web") {
                const dest =
                    (FileSystem.documentDirectory ||
                        FileSystem.cacheDirectory ||
                        "") + filename;
                await FileSystem.copyAsync({ from: result.uri, to: dest });
                shareUri = dest;
            }

            if (Platform.OS === "web") {
                const base64 = (result as any).base64;
                if (base64) {
                    const doc = (globalThis as any)?.document;
                    if (doc) {
                        const a = doc.createElement("a");
                        a.href = `data:application/pdf;base64,${base64}`;
                        a.download = filename;
                        a.click();
                    }
                } else {
                    await Print.printAsync({ html });
                }
            } else {
                await Sharing.shareAsync(shareUri, {
                    UTI: "com.adobe.pdf",
                    mimeType: "application/pdf",
                    dialogTitle,
                });
            }
        } catch (e: any) {
            showError(e?.message || "Failed to generate invoice");
        }
    };

    const onPrintReceipt = async (row: PlanRow, index: number) => {
        const receiptLabel = ordinalWord(index);
        const html = await htmlForDocument({
            mode: "receipt",
            logoDataUrl,
            companyName: COMPANY_NAME,
            clientName: name,
            projectName: project,
            engagement,
            rows: [row],
            total: sumRows([row]),
            account: {
                accountName: ACCOUNT_DETAILS.accountName,
                accountNumber: ACCOUNT_DETAILS.accountNumber,
                bankName: ACCOUNT_DETAILS.bankName,
            },
            proofInstruction: PROOF_INSTRUCTION,
        });

        const filename = `${makeFriendlyFileName(COMPANY_NAME)} ${makeFriendlyFileName(
            project || "Company",
        )} ${receiptLabel} Receipt.pdf`;

        const result = await Print.printToFileAsync({
            html,
            base64: Platform.OS === "web",
        });

        let shareUri = result.uri;

        if (Platform.OS !== "web") {
            const dest =
                (FileSystem.documentDirectory ||
                    FileSystem.cacheDirectory ||
                    "") + filename;
            await FileSystem.copyAsync({ from: result.uri, to: dest });
            shareUri = dest;
        }

        if (Platform.OS === "web") {
            const base64 = (result as any).base64;
            if (base64) {
                const doc = (globalThis as any)?.document;
                if (doc) {
                    const a = doc.createElement("a");
                    a.href = `data:application/pdf;base64,${base64}`;
                    a.download = filename;
                    a.click();
                }
            } else {
                await Print.printAsync({ html });
            }
        } else {
            await Sharing.shareAsync(shareUri, {
                UTI: "com.adobe.pdf",
                mimeType: "application/pdf",
                dialogTitle: "Print Receipt",
            });
        }
    };

    const Labeled = ({
        label,
        children,
        className,
    }: {
        label: string;
        children: React.ReactNode;
        className?: string;
    }) => (
        <View className={clsx("mb-4", className)}>
            <Text className="mb-2 text-[13px] text-gray-700 dark:text-slate-200 font-kumbh">
                {label}
            </Text>
            {children}
        </View>
    );

    const headerSaveDisabled =
        adding || isSaving || loadingClient || !hasChangesToSave;
    const isExternalReceivable = Boolean((client as any)?.isExternal);
    const isIOS = Platform.OS === "ios";

    const onHeaderBackPress = React.useCallback(() => {
        if (router.canGoBack()) {
            router.back();
            return;
        }
        router.replace("/(admin)/finance");
    }, [router]);

    const openReceivableEditor = React.useCallback(() => {
        if (!clientId) {
            showError("Client not ready yet.");
            return;
        }

        router.push({
            pathname: "/(admin)/finance/receivable",
            params: { clientId },
        });
    }, [clientId, router]);

    const handleDeleteExternalReceivable = React.useCallback(() => {
        if (!clientId) {
            showError("Client not ready yet.");
            return;
        }

        Alert.alert(
            "Delete receivable",
            "This will delete this external receivable and its payment history.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await dispatch(deleteClient(clientId)).unwrap();
                            await dispatch(fetchClients(clientFilters));
                            showSuccess("External receivable deleted.");
                            if (router.canGoBack()) {
                                router.back();
                            } else {
                                router.replace("/(admin)/finance");
                            }
                        } catch (e: any) {
                            showError(
                                e?.message ||
                                    "Failed to delete external receivable",
                            );
                        }
                    },
                },
            ],
        );
    }, [clientId, clientFilters, dispatch, router]);

    return (
        <SafeAreaView
            edges={
                isIOS
                    ? ["left", "right", "bottom"]
                    : ["top", "left", "right", "bottom"]
            }
            className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
        >
            <PlatformAdaptiveHeader
                title="Installment Payment"
                backgroundColor="#F5F7FB"
                onBackPress={onHeaderBackPress}
                headerRight={() => (
                    <Pressable
                        onPress={handleSave}
                        disabled={headerSaveDisabled}
                        className={`w-10 h-10 rounded-full items-center justify-center ios:mr-3 ${
                            headerSaveDisabled ? "bg-gray-200 dark:bg-[#27344E]" : "bg-primary"
                        }`}
                    >
                        {adding || isSaving ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <Check
                                size={20}
                                color={headerSaveDisabled ? "#9CA3AF" : "#FFFFFF"}
                            />
                        )}
                    </Pressable>
                )}
            />

            {/* Body */}
            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.select({
                    ios: "padding",
                    android: "height",
                })}
                // keyboardVerticalOffset={
                //     Platform.select({ ios: 8, android: 0 }) as number
                // }
            >
                <ScrollView
                    className="flex-1"
                    keyboardShouldPersistTaps="handled"
                    contentContainerClassName="px-5 pt-2 pb-32"
                    showsVerticalScrollIndicator={false}
                >
                    {/* Summary card */}
                    <View className="rounded-[28px] p-5 bg-primary">
                        <View className="flex-row justify-between items-start">
                            <View className="flex-1 pr-2">
                                <Text className="font-kumbhBold text-white text-[18px]">
                                    {loadingClient
                                        ? "Loading…"
                                        : project || "—"}
                                </Text>
                                <Text className="font-kumbh text-white/80 text-sm mt-1">
                                    {loadingClient ? "" : name || "—"}
                                </Text>
                            </View>
                            <View
                                className={clsx(
                                    "px-3 py-1 rounded-full",
                                    getEngagementBadge(engagement),
                                )}
                            >
                                <Text className="text-xs font-kumbhBold text-white">
                                    {engagement || "—"}
                                </Text>
                            </View>
                        </View>

                        <View className="flex-row mt-4 gap-3">
                            <View className="flex-1 rounded-2xl bg-white/15 px-3.5 py-2.5">
                                <Text className="text-xs text-white/75 font-kumbh">
                                    Total
                                </Text>
                                <Text className="font-kumbhBold text-white text-[16px] mt-0.5">
                                    {N(totalAmount)}
                                </Text>
                            </View>
                            <View className="flex-1 rounded-2xl bg-white/15 px-3.5 py-2.5">
                                <Text className="text-xs text-white/75 font-kumbh">
                                    Outstanding
                                </Text>
                                <Text className="font-kumbhBold text-white text-[16px] mt-0.5">
                                    {N(remaining)}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Plan header + small Add Row button in same container */}
                    <View className="mt-6 flex-row items-center justify-between">
                        <SectionTitle className="m-0">
                            Installment Plan
                        </SectionTitle>
                        <Pressable
                            onPress={addRow}
                            className="px-4 py-2 rounded-full bg-primary active:opacity-90"
                        >
                            <View
                                className="flex-row items-center"
                                style={{ gap: 6 }}
                            >
                                <Plus size={15} color="#fff" />
                                <Text className="text-white font-kumbhBold text-[13px]">
                                    Add Row
                                </Text>
                            </View>
                        </Pressable>
                    </View>

                    {/* Plan rows */}
                    {rows.map((row, idx) => {
                        const isPaid = Boolean(row.isPaid);
                        const rowKey =
                            row.paymentId || row._localId || `temp-${idx}`;
                        return (
                            <View
                                key={rowKey}
                                className="mt-3 rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] p-4"
                            >
                                <View className="flex-row items-center justify-between">
                                    <Text className="font-kumbhBold text-sm text-[#111827] dark:text-slate-50">
                                        Installment {idx + 1}
                                    </Text>
                                    <View className="flex-row items-center gap-2">
                                        <Pressable
                                            onPress={() => togglePaid(idx)}
                                            className={clsx(
                                                "px-3 py-1 rounded-full border",
                                                isPaid
                                                    ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-100 dark:border-emerald-900/60"
                                                    : "bg-amber-50 dark:bg-amber-950/50 border-amber-100 dark:border-amber-900/60",
                                            )}
                                        >
                                            <Text
                                                className={`text-[11px] font-kumbhBold ${
                                                    isPaid
                                                        ? "text-emerald-700 dark:text-emerald-300"
                                                        : "text-amber-700 dark:text-amber-300"
                                                }`}
                                            >
                                                {isPaid ? "Paid" : "Not Paid"}
                                            </Text>
                                        </Pressable>
                                        {isPaid && (
                                            <Pressable
                                                onPress={() =>
                                                    onPrintReceipt(row, idx)
                                                }
                                                className="w-9 h-9 rounded-full bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center"
                                            >
                                                <Printer
                                                    size={16}
                                                    color="#4C5FAB"
                                                />
                                            </Pressable>
                                        )}
                                    </View>
                                </View>

                                <View
                                    className="flex-row items-end mt-3.5"
                                    style={{ gap: 8 }}
                                >
                                    <View style={{ flex: 1 }}>
                                        <Text className="mb-1.5 text-xs text-[#6B7280] dark:text-slate-400 font-kumbhBold">
                                            Receivable Amount
                                        </Text>
                                        <AmountInput
                                            value={row.amount}
                                            onChange={(t) =>
                                                handleAmountChange(idx, t)
                                            }
                                            editable={true}
                                        />
                                    </View>

                                    <View>
                                        <Text className="mb-1.5 text-xs text-[#6B7280] dark:text-slate-400 font-kumbhBold">
                                            Date due
                                        </Text>
                                        <Pressable
                                            disabled={false}
                                            onPress={() => {
                                                setDateIdx(idx);
                                                setPickerDate(parseDueDate(row.due));
                                            }}
                                            className="h-12 rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-3.5 justify-center"
                                            style={{ minWidth: 112 }}
                                        >
                                            <Text className="font-kumbh text-[13px] text-[#111827] dark:text-slate-50 text-center">
                                                {row.due || "DD/MM/YYYY"}
                                            </Text>
                                        </Pressable>
                                    </View>

                                    <Pressable
                                        onPress={() =>
                                            deleteRow(idx, row.paymentId)
                                        }
                                        className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/50 items-center justify-center"
                                    >
                                        <Trash2 size={18} color="#B91C1C" />
                                    </Pressable>
                                </View>
                            </View>
                        );
                    })}

                    {/* Bottom actions: Generate Invoice / Receipts */}
                    <View className="mt-6 flex-row" style={{ gap: 12 }}>
                        <Pressable
                            onPress={() =>
                                onBuildDocument(
                                    "invoice",
                                    unpaidRows,
                                    "Generate Invoice",
                                )
                            }
                            className="flex-1 h-14 rounded-2xl bg-[#4C5FAB] items-center justify-center active:opacity-90"
                        >
                            <Text className="text-white font-kumbhBold text-center">
                                Generate Invoice
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={() =>
                                onBuildDocument(
                                    "receipt",
                                    paidRows,
                                    "Generate Receipts",
                                )
                            }
                            className="flex-1 h-14 rounded-2xl bg-[#111827] dark:bg-[#1E2949] items-center justify-center active:opacity-90"
                        >
                            <Text className="text-white font-kumbhBold text-center">
                                Generate Receipts
                            </Text>
                        </Pressable>
                    </View>
                </ScrollView>
                {isExternalReceivable ? (
                    <View className="mt-4 flex-row px-5" style={{ gap: 12 }}>
                        <Pressable
                            onPress={openReceivableEditor}
                            disabled={loadingClient}
                            className={clsx(
                                "flex-1 h-12 rounded-2xl border border-[#4C5FAB] dark:border-[#93A8FF] items-center justify-center flex-row active:opacity-90",
                                loadingClient && "opacity-60",
                            )}
                        >
                            <Edit2 size={18} color="#4C5FAB" />
                            <Text className="ml-2 text-[#4C5FAB] dark:text-[#93A8FF] font-kumbhBold text-center">
                                Edit Receivable
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={handleDeleteExternalReceivable}
                            disabled={loadingClient || isSaving}
                            className={clsx(
                                "flex-1 h-12 rounded-2xl bg-red-50 dark:bg-red-950/50 items-center justify-center flex-row active:opacity-90",
                                (loadingClient || isSaving) && "opacity-60",
                            )}
                        >
                            <Trash2 size={18} color="#DC2626" />
                            <Text className="ml-2 text-red-600 dark:text-red-300 font-kumbhBold text-center">
                                Delete
                            </Text>
                        </Pressable>
                    </View>
                ) : null}
            </KeyboardAvoidingView>

            {/* Date picker */}
            <DatePickerModal
                visible={dateIdx !== null}
                value={pickerDate}
                onCancel={() => setDateIdx(null)}
                onDone={(selectedDate) => {
                    const finalDate =
                        selectedDate instanceof Date
                            ? selectedDate
                            : pickerDate;
                    if (dateIdx !== null && finalDate) {
                        updateRow(dateIdx, { due: fmtDMY(finalDate) });
                    }
                    setDateIdx(null);
                }}
                onDateChange={(d) => {
                    setPickerDate(d);
                }}
            />
        </SafeAreaView>
    );
}
