// app/(admin)/finance/import-statement.tsx
import React, { useState, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  FileUp,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react-native";

import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import { CustomTextInput } from "@/components/ui/CustomInput";
import { showError, showSuccess } from "@/components/ui/toast";
import { useAppDispatch } from "@/store/hooks";
import {
  parseBankStatement,
  confirmBankStatementImport,
  fetchFinance,
} from "@/redux/finance/finance.thunks";
import { fetchClients } from "@/redux/client/client.thunks";
import type {
  StatementInfo,
  StatementSummary,
  StatementTransaction,
} from "@/redux/finance/finance.types";
import { useAppTheme } from "@/hooks/useAppTheme";

const NGN = (n: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(n);

const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDisplayDate(dateInput?: string | Date) {
  try {
    if (!dateInput) return "";
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return "";
    const month = MONTH_NAMES_SHORT[d.getMonth()];
    const day = d.getDate();
    const year = d.getFullYear();
    return `${month} ${day}, ${year}`;
  } catch {
    return "";
  }
}

const RECEIVABLE_SOURCE_OPTIONS = [
  "Consulting",
  "Inner Circle",
  "BWE",
  "Partnerships",
  "Retreat",
  "Books",
  "Internal Transfer",
  "Others",
] as const;

type Step = "upload" | "processing" | "review" | "success";
type FilterTab = "all" | "receivables" | "expenses" | "duplicates" | "excluded";
export type ImportScope = "both" | "expenses" | "receivables";

export default function ImportStatementScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const isIOS = Platform.OS === "ios";

  // Step state
  const [step, setStep] = useState<Step>("upload");
  const [importScope, setImportScope] = useState<ImportScope>("both");
  const [showScopeMenu, setShowScopeMenu] = useState(false);

  // Upload state
  const [selectedFile, setSelectedFile] = useState<{
    uri: string;
    name: string;
    size?: number;
    type?: string;
  } | null>(null);

  // Parsed Data state
  const [importId, setImportId] = useState<string>("");
  const [statementInfo, setStatementInfo] = useState<StatementInfo | null>(
    null,
  );
  const [_summary, setSummary] = useState<StatementSummary | null>(null);
  const [transactions, setTransactions] = useState<StatementTransaction[]>([]);

  // Review & Filter state
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Editing modal state
  const [editingTxn, setEditingTxn] = useState<StatementTransaction | null>(
    null,
  );
  const [editAmount, setEditAmount] = useState("");
  const [editNarration, setEditNarration] = useState("");
  const [editClientName, setEditClientName] = useState("");
  const [editCompanyName, setEditCompanyName] = useState("");
  const [editSource, setEditSource] = useState<string>("Others");
  const [editType, setEditType] = useState<"receivable" | "expense">("expense");

  // Confirmation modal state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmedSummary, setConfirmedSummary] = useState<{
    totalImported: number;
    expensesCount: number;
    receivablesCount: number;
    totalExpenseAmount: number;
    totalReceivableAmount: number;
    excludedCount: number;
    importScope?: ImportScope;
  } | null>(null);

  // Pick document handler
  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf"],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setSelectedFile({
          uri: asset.uri,
          name: asset.name,
          size: asset.size,
          type: asset.mimeType || "application/pdf",
        });
      }
    } catch (err: any) {
      showError(
        "Failed to select document: " + (err?.message || "Unknown error"),
      );
    }
  };

  // Parse statement handler
  const handleStartProcessing = async () => {
    if (!selectedFile) {
      return showError("Please select a bank statement PDF first");
    }

    try {
      setStep("processing");

      const res = await dispatch(
        parseBankStatement({
          uri: selectedFile.uri,
          name: selectedFile.name,
          type: selectedFile.type,
        }),
      ).unwrap();

      if (res.success && res.data) {
        setImportId(res.data.importId);
        setStatementInfo(res.data.statementInfo);
        setSummary(res.data.summary);
        setTransactions(res.data.transactions || []);
        setStep("review");
        showSuccess(
          `Extracted ${res.data.transactions?.length || 0} transactions`,
        );
      } else {
        setStep("upload");
        showError(res.message || "Failed to parse bank statement");
      }
    } catch (err: any) {
      setStep("upload");
      showError(err?.message || "Error processing bank statement");
    }
  };

  // Toggle Exclude
  const handleToggleExclude = (tempId: string) => {
    setTransactions((prev) =>
      prev.map((t) =>
        t.tempId === tempId ? { ...t, excluded: !t.excluded } : t,
      ),
    );
  };

  // Toggle Type (Receivable <-> Expense)
  const handleToggleType = (tempId: string) => {
    setTransactions((prev) =>
      prev.map((t) => {
        if (t.tempId === tempId) {
          const nextType = t.type === "receivable" ? "expense" : "receivable";
          return {
            ...t,
            type: nextType,
            source:
              nextType === "receivable" ? t.source || "Others" : undefined,
          };
        }
        return t;
      }),
    );
  };

  // Exclude all duplicates
  const handleExcludeAllDuplicates = () => {
    setTransactions((prev) =>
      prev.map((t) => (t.isDuplicate ? { ...t, excluded: true } : t)),
    );
    showSuccess("All duplicate transactions marked as excluded");
  };

  // Include all
  const handleIncludeAll = () => {
    setTransactions((prev) => prev.map((t) => ({ ...t, excluded: false })));
    showSuccess("All transactions marked as included");
  };

  // Delete single transaction from review
  const handleDeleteTxn = (tempId: string) => {
    setTransactions((prev) => prev.filter((t) => t.tempId !== tempId));
  };

  // Open Edit Modal
  const handleOpenEdit = (item: StatementTransaction) => {
    setEditingTxn(item);
    setEditAmount(String(item.amount));
    setEditNarration(item.narration);
    setEditClientName(item.clientName || "");
    setEditCompanyName(item.companyName || "");
    setEditSource(item.source || "Others");
    setEditType(item.type);
  };

  // Save Edit Modal
  const handleSaveEdit = () => {
    if (!editingTxn) return;
    const parsedAmount = parseFloat(editAmount.replace(/,/g, ""));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return showError("Please enter a valid amount");
    }

    setTransactions((prev) =>
      prev.map((t) => {
        if (t.tempId === editingTxn.tempId) {
          return {
            ...t,
            amount: parsedAmount,
            narration: editNarration.trim(),
            type: editType,
            clientName:
              editType === "receivable" ? editClientName.trim() : undefined,
            companyName:
              editType === "receivable" ? editCompanyName.trim() : undefined,
            source: editType === "receivable" ? editSource : undefined,
          };
        }
        return t;
      }),
    );

    setEditingTxn(null);
    showSuccess("Transaction updated");
  };

  // Confirm & Submit Import
  // Confirm & Submit Import
  const handleConfirmImport = async () => {
    if (!importId) return;

    try {
      setIsConfirming(true);
      const activeTxns = transactions.filter((t) => {
        if (t.excluded) return false;
        if (importScope === "expenses") return t.type === "expense";
        if (importScope === "receivables") return t.type === "receivable";
        return true;
      });

      if (activeTxns.length === 0) {
        setIsConfirming(false);
        setShowConfirmModal(false);
        return showError(
          `No transactions selected for import under "${importScope}" scope.`,
        );
      }

      // Mark any transactions not matching scope as excluded
      const txnsToSubmit = transactions.map((t) => {
        if (t.excluded) return t;
        if (importScope === "expenses" && t.type !== "expense") {
          return {
            ...t,
            excluded: true,
            duplicateReason: "Excluded by scope (expenses only)",
          };
        }
        if (importScope === "receivables" && t.type !== "receivable") {
          return {
            ...t,
            excluded: true,
            duplicateReason: "Excluded by scope (receivables only)",
          };
        }
        return t;
      });

      const res = await dispatch(
        confirmBankStatementImport({
          importId,
          transactions: txnsToSubmit,
          importScope,
        }),
      ).unwrap();

      if (res.success && res.data) {
        setConfirmedSummary({
          ...res.data.summary,
          importScope,
        });
        setShowConfirmModal(false);
        setStep("success");
        showSuccess("Bank statement import completed!");

        // Refresh finance and clients in background
        dispatch(fetchFinance());
        dispatch(fetchClients({ page: 1, limit: 100 }));
      } else {
        showError(res.message || "Failed to confirm import");
      }
    } catch (err: any) {
      showError(err?.message || "Failed to confirm import");
    } finally {
      setIsConfirming(false);
    }
  };

  // Active metrics computed from current state
  const metrics = useMemo(() => {
    const total = transactions.length;
    const active = transactions.filter((t) => !t.excluded);
    const excluded = transactions.filter((t) => t.excluded);
    const duplicates = transactions.filter((t) => t.isDuplicate);

    const recs = active.filter((t) => t.type === "receivable");
    const exps = active.filter((t) => t.type === "expense");

    const totalRecAmount = recs.reduce((sum, t) => sum + (t.amount || 0), 0);
    const totalExpAmount = exps.reduce((sum, t) => sum + (t.amount || 0), 0);

    const effectiveActiveTxns = active.filter((t) => {
      if (importScope === "expenses") return t.type === "expense";
      if (importScope === "receivables") return t.type === "receivable";
      return true;
    });

    const effectiveAmount =
      importScope === "expenses"
        ? totalExpAmount
        : importScope === "receivables"
          ? totalRecAmount
          : totalRecAmount + totalExpAmount;

    return {
      total,
      activeCount: active.length,
      effectiveCount: effectiveActiveTxns.length,
      effectiveAmount,
      excludedCount: excluded.length,
      duplicatesCount: duplicates.length,
      receivablesCount: recs.length,
      expensesCount: exps.length,
      totalRecAmount,
      totalExpAmount,
    };
  }, [transactions, importScope]);

  // Filtered transactions for review list
  const filteredTransactions = useMemo(() => {
    let list = transactions;

    if (filterTab === "receivables") {
      list = list.filter((t) => t.type === "receivable" && !t.excluded);
    } else if (filterTab === "expenses") {
      list = list.filter((t) => t.type === "expense" && !t.excluded);
    } else if (filterTab === "duplicates") {
      list = list.filter((t) => t.isDuplicate);
    } else if (filterTab === "excluded") {
      list = list.filter((t) => t.excluded);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (t) =>
          (t.narration || "").toLowerCase().includes(q) ||
          (t.clientName || "").toLowerCase().includes(q) ||
          (t.companyName || "").toLowerCase().includes(q) ||
          (t.reference || "").toLowerCase().includes(q) ||
          String(t.amount).includes(q),
      );
    }

    return list;
  }, [transactions, filterTab, searchQuery]);

  return (
    <SafeAreaView
      className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
      edges={isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]}
    >
      <PlatformAdaptiveHeader
        title={
          step === "upload"
            ? "Import Bank Statement"
            : step === "processing"
              ? "Processing Statement"
              : step === "review"
                ? "Review Transactions"
                : "Import Summary"
        }
        backgroundColor="#F5F7FB"
        onBackPress={() => {
          if (step === "review") {
            Alert.alert(
              "Discard Import?",
              "Are you sure you want to go back? Extracted transactions will not be saved.",
              [
                { text: "Continue Reviewing", style: "cancel" },
                {
                  text: "Discard",
                  style: "destructive",
                  onPress: () => router.back(),
                },
              ],
            );
          } else {
            router.back();
          }
        }}
        headerRight={
          step === "upload" || step === "review"
            ? () => (
                <Pressable
                  onPress={() => setShowScopeMenu(true)}
                  hitSlop={8}
                  className="h-9 w-9 rounded-full bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E] items-center justify-center"
                >
                  {importScope === "both" ? (
                    <ArrowUpDown size={17} color="#4C5FAB" />
                  ) : importScope === "expenses" ? (
                    <ArrowUpRight size={17} color="#E11D48" />
                  ) : (
                    <ArrowDownLeft size={17} color="#059669" />
                  )}
                </Pressable>
              )
            : undefined
        }
      />

      {/* ───────── STEP 1: UPLOAD VIEW ───────── */}
      {step === "upload" && (
        <ScrollView
          className="flex-1 px-4 pt-3 pb-10"
          showsVerticalScrollIndicator={false}
        >
          {/* Header info */}
          <View className="mb-4 rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] p-4">
            <Text className="text-[18px] font-kumbhBold text-[#111827] dark:text-slate-50 mb-1">
              Upload Bank Statement
            </Text>
            <Text className="text-[13px] font-kumbh text-[#6B7280] dark:text-slate-400 leading-5">
              Upload your official bank statement PDF. Credits are classified as
              Receivables, and debits as Expenses.
            </Text>
          </View>

          {/* Upload Card */}
          <Pressable
            onPress={handlePickDocument}
            className={clsx(
              "rounded-[28px] border-2 border-dashed p-8 items-center justify-center mb-5",
              selectedFile
                ? "border-[#4C5FAB] dark:border-[#93A8FF] bg-[#EEF2FF]/60"
                : "border-gray-200 dark:border-[#27344E] bg-white dark:bg-[#151D30]",
            )}
          >
            <View
              className={clsx(
                "w-16 h-16 rounded-2xl items-center justify-center mb-4",
                selectedFile ? "bg-[#EEF2FF] dark:bg-[#1E2949]" : "bg-[#F5F7FB] dark:bg-[#1D263B]",
              )}
            >
              {selectedFile ? (
                <FileText size={30} color="#4C5FAB" />
              ) : (
                <FileUp size={30} color={colors.iconMuted} />
              )}
            </View>

            {selectedFile ? (
              <View className="items-center">
                <Text
                  className="text-base font-kumbhBold text-[#111827] dark:text-slate-50 text-center mb-1"
                  numberOfLines={1}
                >
                  {selectedFile.name}
                </Text>
                <Text className="text-xs font-kumbh text-[#6B7280] dark:text-slate-400 mb-3">
                  {selectedFile.size
                    ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready`
                    : "Ready for processing"}
                </Text>
                <View className="flex-row items-center gap-1.5 bg-[#EEF2FF] dark:bg-[#1E2949] px-3.5 py-1.5 rounded-full">
                  <Check size={14} color="#4C5FAB" />
                  <Text className="text-xs font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]">
                    Tap to change file
                  </Text>
                </View>
              </View>
            ) : (
              <View className="items-center">
                <Text className="text-base font-kumbhBold text-[#111827] dark:text-slate-50 mb-1">
                  Select Statement PDF
                </Text>
                <Text className="text-xs font-kumbh text-[#6B7280] dark:text-slate-400 text-center mb-4">
                  Supports multi-page bank statements (up to 50MB)
                </Text>
                <View className="bg-[#4C5FAB] px-5 py-2.5 rounded-full flex-row items-center gap-2">
                  <Upload size={15} color="#FFFFFF" />
                  <Text className="text-white font-kumbhBold text-[13px]">
                    Browse Files
                  </Text>
                </View>
              </View>
            )}
          </Pressable>

          {/* Action Button */}
          <Pressable
            onPress={handleStartProcessing}
            disabled={!selectedFile}
            className={clsx(
              "h-14 rounded-2xl items-center justify-center flex-row gap-2 mb-6",
              selectedFile ? "bg-[#4C5FAB] active:opacity-90" : "bg-gray-200 dark:bg-[#27344E]",
            )}
          >
            <FileSpreadsheet
              size={19}
              color={selectedFile ? "#FFFFFF" : "#9CA3AF"}
            />
            <Text
              className={clsx(
                "font-kumbhBold text-[15px]",
                selectedFile ? "text-white" : "text-gray-400 dark:text-slate-400",
              )}
            >
              Process Bank Statement
            </Text>
          </Pressable>
        </ScrollView>
      )}

      {/* ───────── STEP 2: PROCESSING VIEW ───────── */}
      {step === "processing" && (
        <View className="flex-1 items-center justify-center px-6">
          <View className="w-20 h-20 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mb-6">
            <ActivityIndicator size="large" color="#4C5FAB" />
          </View>
          <Text className="text-xl font-kumbhBold text-[#111827] dark:text-slate-50 text-center mb-2">
            Extracting Transactions…
          </Text>
          <Text className="text-sm font-kumbh text-[#6B7280] dark:text-slate-400 text-center mb-8">
            Reading PDF pages, categorizing credits into receivables, debits
            into expenses, and checking for duplicates.
          </Text>

          <View className="w-full bg-white dark:bg-[#151D30] rounded-[28px] p-5 border border-gray-100 dark:border-[#243049]">
            <View className="flex-row items-center gap-3 py-2.5 border-b border-gray-100 dark:border-[#243049]">
              <CheckCircle2 size={18} color="#059669" />
              <Text className="text-[13px] font-kumbh text-[#374151] dark:text-slate-200">
                Validating document structure
              </Text>
            </View>
            <View className="flex-row items-center gap-3 py-2.5 border-b border-gray-100 dark:border-[#243049]">
              <ActivityIndicator size="small" color="#4C5FAB" />
              <Text className="text-[13px] font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]">
                Parsing transaction table & narrations
              </Text>
            </View>
            <View className="flex-row items-center gap-3 py-2.5">
              <View className="w-4 h-4 rounded-full border-2 border-gray-300 dark:border-[#334155]" />
              <Text className="text-[13px] font-kumbh text-[#9CA3AF] dark:text-slate-400">
                Checking against existing database records
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* ───────── STEP 3: REVIEW TRANSACTIONS VIEW ───────── */}
      {step === "review" && (
        <View className="flex-1">
          {/* Statement Overview Header Card */}
          <View className="px-4 pt-3 pb-3 bg-white dark:bg-[#151D30] border-b border-gray-100 dark:border-[#243049]">
            {statementInfo && (
              <View className="flex-row items-center justify-between mb-2.5">
                <View className="flex-1 pr-2">
                  <Text className="text-[11px] font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF] uppercase tracking-wider">
                    {statementInfo.bankName || "Moniepoint MFB"}
                  </Text>
                  <Text
                    className="text-[15px] font-kumbhBold text-[#111827] dark:text-slate-50"
                    numberOfLines={1}
                  >
                    {statementInfo.accountName || "Hexavia Consulting Limited"}
                  </Text>
                </View>
                {statementInfo.accountNumber ? (
                  <View className="bg-[#EEF2FF] dark:bg-[#1E2949] px-3 py-1 rounded-full">
                    <Text className="text-xs font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]">
                      #{statementInfo.accountNumber}
                    </Text>
                  </View>
                ) : null}
              </View>
            )}

            {/* Metric Counters */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="flex-row mt-1"
              contentContainerClassName="gap-2"
            >
              <View className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900/60 px-3.5 py-2 rounded-2xl">
                <Text className="text-[10px] font-kumbhBold text-emerald-700 dark:text-emerald-300 uppercase">
                  Receivables ({metrics.receivablesCount})
                </Text>
                <Text className="text-sm font-kumbhBold text-emerald-800 dark:text-emerald-300">
                  {NGN(metrics.totalRecAmount)}
                </Text>
              </View>

              <View className="bg-rose-50 dark:bg-rose-950/50 border border-rose-100 dark:border-rose-900/60 px-3.5 py-2 rounded-2xl">
                <Text className="text-[10px] font-kumbhBold text-rose-700 dark:text-rose-300 uppercase">
                  Expenses ({metrics.expensesCount})
                </Text>
                <Text className="text-sm font-kumbhBold text-rose-800">
                  {NGN(metrics.totalExpAmount)}
                </Text>
              </View>

              {metrics.duplicatesCount > 0 && (
                <View className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 px-3.5 py-2 rounded-2xl">
                  <Text className="text-[10px] font-kumbhBold text-amber-700 dark:text-amber-300 uppercase">
                    Duplicates ({metrics.duplicatesCount})
                  </Text>
                  <Text className="text-xs font-kumbh text-amber-800 dark:text-amber-300">
                    Flagged & Excluded
                  </Text>
                </View>
              )}

              <View className="bg-[#F5F7FB] dark:bg-[#1D263B] border border-gray-200 dark:border-[#27344E] px-3.5 py-2 rounded-2xl">
                <Text className="text-[10px] font-kumbhBold text-[#6B7280] dark:text-slate-400 uppercase">
                  Excluded ({metrics.excludedCount})
                </Text>
                <Text className="text-xs font-kumbh text-[#6B7280] dark:text-slate-400">
                  Will not import
                </Text>
              </View>
            </ScrollView>

            {/* Search and Filter Row */}
            <View className="mt-3 flex-row items-center gap-2">
              <View className="flex-1 h-11 bg-[#F5F7FB] dark:bg-[#1D263B] rounded-2xl px-3.5 flex-row items-center border border-gray-200 dark:border-[#27344E]">
                <Search size={15} color="#9CA3AF" />
                <CustomTextInput
                  placeholder="Search extracted transactions…"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  className="ml-2 flex-1 h-full text-[13px]"
                />
                {searchQuery ? (
                  <Pressable onPress={() => setSearchQuery("")}>
                    <X size={14} color="#9CA3AF" />
                  </Pressable>
                ) : null}
              </View>

              {metrics.duplicatesCount > 0 && (
                <Pressable
                  onPress={handleExcludeAllDuplicates}
                  className="bg-amber-100 dark:bg-amber-900/50 px-3 py-2.5 rounded-2xl border border-amber-200 dark:border-amber-800/70"
                >
                  <Text className="text-xs font-kumbhBold text-amber-800 dark:text-amber-300">
                    Skip Dupes
                  </Text>
                </Pressable>
              )}

              {metrics.excludedCount > 0 && (
                <Pressable
                  onPress={handleIncludeAll}
                  className="bg-[#F5F7FB] dark:bg-[#1D263B] px-3 py-2.5 rounded-2xl border border-gray-200 dark:border-[#27344E]"
                >
                  <Text className="text-xs font-kumbhBold text-[#374151] dark:text-slate-200">
                    Include All
                  </Text>
                </Pressable>
              )}
            </View>

            {/* Category Filter Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="flex-row mt-2.5"
              contentContainerClassName="gap-2"
            >
              {(
                [
                  ["all", `All (${metrics.total})`],
                  ["receivables", `Receivables (${metrics.receivablesCount})`],
                  ["expenses", `Expenses (${metrics.expensesCount})`],
                  ...(metrics.duplicatesCount > 0
                    ? [
                        [
                          "duplicates",
                          `Duplicates (${metrics.duplicatesCount})`,
                        ],
                      ]
                    : []),
                  ["excluded", `Excluded (${metrics.excludedCount})`],
                ] as [FilterTab, string][]
              ).map(([tabKey, label]) => {
                const active = filterTab === tabKey;
                return (
                  <Pressable
                    key={tabKey}
                    onPress={() => setFilterTab(tabKey)}
                    className={clsx(
                      "px-3.5 py-1.5 rounded-full border",
                      active
                        ? "bg-[#4C5FAB] border-[#4C5FAB]"
                        : "bg-[#F5F7FB] dark:bg-[#1D263B] border-gray-200 dark:border-[#27344E]",
                    )}
                  >
                    <Text
                      className={clsx(
                        "text-xs font-kumbhBold",
                        active ? "text-white" : "text-[#4B5563] dark:text-slate-300",
                      )}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Transaction List */}
          <FlatList
            data={filteredTransactions}
            keyExtractor={(item) => item.tempId}
            contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View className="mt-4 rounded-[28px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] px-6 py-12 items-center">
                <FileText size={32} color="#9CA3AF" />
                <Text className="mt-3 text-sm font-kumbhBold text-[#6B7280] dark:text-slate-400">
                  No transactions match your filter
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isRec = item.type === "receivable";
              const isOutOfScope =
                (importScope === "expenses" && isRec) ||
                (importScope === "receivables" && !isRec);
              return (
                <View
                  className={clsx(
                    "bg-white dark:bg-[#151D30] rounded-[22px] p-4 mb-3 border",
                    item.excluded || isOutOfScope
                      ? "border-gray-200 dark:border-[#27344E] opacity-60 bg-gray-50 dark:bg-[#1D263B]"
                      : item.isDuplicate
                        ? "border-amber-300 bg-amber-50/20"
                        : "border-gray-100 dark:border-[#243049]",
                  )}
                >
                  {/* Top Row: Type Badge + Switcher + Exclude Checkbox */}
                  <View className="flex-row items-center justify-between mb-2">
                    <View className="flex-row items-center gap-2">
                      {/* Type pill / toggle */}
                      <Pressable
                        onPress={() => handleToggleType(item.tempId)}
                        className={clsx(
                          "flex-row items-center gap-1 px-2.5 py-1 rounded-full",
                          isRec ? "bg-emerald-100 dark:bg-emerald-900/50" : "bg-rose-100 dark:bg-rose-900/50",
                        )}
                      >
                        {isRec ? (
                          <ArrowDownLeft size={13} color="#059669" />
                        ) : (
                          <ArrowUpRight size={13} color="#E11D48" />
                        )}
                        <Text
                          className={clsx(
                            "text-xs font-kumbhBold",
                            isRec ? "text-emerald-800 dark:text-emerald-300" : "text-rose-800",
                          )}
                        >
                          {isRec ? "Receivable" : "Expense"}
                        </Text>
                        <Text className="text-[10px] text-gray-400 dark:text-slate-400 font-kumbh ml-0.5">
                          (switch)
                        </Text>
                      </Pressable>

                      {/* Out of scope badge */}
                      {isOutOfScope && !item.excluded && (
                        <View className="bg-gray-100 dark:bg-[#1D263B] border border-gray-200 dark:border-[#27344E] px-2 py-0.5 rounded-md">
                          <Text className="text-[10px] font-kumbhBold text-gray-500 dark:text-slate-400">
                            Skipped by scope
                          </Text>
                        </View>
                      )}

                      {/* Source badge for receivables */}
                      {isRec && item.source && (
                        <View className="bg-indigo-50 dark:bg-[#1E2949] border border-indigo-100 dark:border-[#334375] px-2 py-0.5 rounded-md">
                          <Text className="text-[11px] font-kumbhBold text-indigo-700 dark:text-indigo-300">
                            {item.source}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Right actions: Exclude & Delete */}
                    <View className="flex-row items-center gap-2">
                      <Pressable
                        onPress={() => handleToggleExclude(item.tempId)}
                        className={clsx(
                          "px-2.5 py-1 rounded-lg border",
                          item.excluded
                            ? "bg-gray-200 dark:bg-[#27344E] border-gray-300 dark:border-[#334155]"
                            : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300",
                        )}
                      >
                        <Text
                          className={clsx(
                            "text-xs font-kumbhBold",
                            item.excluded
                              ? "text-gray-600 dark:text-slate-300"
                              : "text-emerald-700 dark:text-emerald-300",
                          )}
                        >
                          {item.excluded ? "+ Include" : "✓ Included"}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleDeleteTxn(item.tempId)}
                        className="w-7 h-7 rounded-lg items-center justify-center bg-gray-100 dark:bg-[#1D263B] active:bg-rose-100"
                      >
                        <Trash2 size={13} color={colors.iconMuted} />
                      </Pressable>
                    </View>
                  </View>

                  {/* Duplicate Alert Banner */}
                  {item.isDuplicate && (
                    <View className="bg-amber-100/70 border border-amber-300 rounded-xl px-2.5 py-1.5 flex-row items-center gap-1.5 mb-2">
                      <AlertTriangle size={13} color="#B45309" />
                      <Text className="text-xs font-kumbhBold text-amber-900 dark:text-amber-200 flex-1">
                        {item.duplicateReason || "Potential duplicate detected"}
                      </Text>
                    </View>
                  )}

                  {/* Middle: Amount & Date */}
                  <View className="flex-row items-center justify-between mb-1.5">
                    <Text
                      className={clsx(
                        "text-lg font-kumbhBold",
                        isRec ? "text-emerald-700 dark:text-emerald-300" : "text-[#111827] dark:text-slate-50",
                        item.excluded && "line-through text-gray-400 dark:text-slate-400",
                      )}
                    >
                      {NGN(item.amount)}
                    </Text>

                    <View className="flex-row items-center gap-1 text-gray-500 dark:text-slate-400">
                      <Calendar size={12} color={colors.iconMuted} />
                      <Text className="text-xs font-kumbh text-gray-500 dark:text-slate-400">
                        {formatDisplayDate(item.date)}
                      </Text>
                    </View>
                  </View>

                  {/* Narration */}
                  <Text
                    className={clsx(
                      "text-xs font-kumbh text-gray-700 dark:text-slate-200 mb-2",
                      item.excluded && "text-gray-400 dark:text-slate-400",
                    )}
                    numberOfLines={2}
                  >
                    {item.narration}
                  </Text>

                  {/* Receivable Details: Client, Company */}
                  {isRec && (
                    <View className="bg-gray-50 dark:bg-[#1D263B] rounded-xl p-2.5 mb-2 border border-gray-100 dark:border-[#243049]">
                      <View className="flex-row items-center justify-between mb-1">
                        <Text className="text-[11px] font-kumbhBold text-gray-400 dark:text-slate-400 uppercase">
                          Client Name:
                        </Text>
                        <Text className="text-xs font-kumbhBold text-gray-800 dark:text-slate-100">
                          {item.clientName || "—"}
                        </Text>
                      </View>
                      {item.companyName ? (
                        <View className="flex-row items-center justify-between mb-1">
                          <Text className="text-[11px] font-kumbhBold text-gray-400 dark:text-slate-400 uppercase">
                            Company:
                          </Text>
                          <Text className="text-xs font-kumbh text-gray-700 dark:text-slate-200">
                            {item.companyName}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  )}

                  {/* Bottom row: Edit button */}
                  <View className="flex-row items-center justify-end pt-1 border-t border-gray-100 dark:border-[#243049]">
                    <Pressable
                      onPress={() => handleOpenEdit(item)}
                      className="flex-row items-center gap-1"
                    >
                      <Text className="text-xs font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]">
                        Edit details
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />

          {/* Bottom Sticky Action Bar */}
          <View className="absolute bottom-0 left-0 right-0 bg-white dark:bg-[#151D30] border-t border-gray-200 dark:border-[#27344E] px-5 py-4 flex-row items-center justify-between">
            <View>
              <Text className="text-xs font-kumbh text-[#6B7280] dark:text-slate-400">
                Ready to import (
                {importScope === "both"
                  ? "All"
                  : importScope === "expenses"
                    ? "Expenses"
                    : "Receivables"}
                ):
              </Text>
              <Text className="text-sm font-kumbhBold text-[#111827] dark:text-slate-50">
                {metrics.effectiveCount} records •{" "}
                {NGN(metrics.effectiveAmount)}
              </Text>
            </View>

            <Pressable
              onPress={() => setShowConfirmModal(true)}
              disabled={metrics.effectiveCount === 0}
              className={clsx(
                "px-5 h-12 rounded-2xl items-center justify-center flex-row gap-2",
                metrics.effectiveCount > 0
                  ? "bg-[#4C5FAB] active:opacity-90"
                  : "bg-gray-200 dark:bg-[#27344E]",
              )}
            >
              <Check
                size={18}
                color={metrics.effectiveCount > 0 ? "#FFFFFF" : "#9CA3AF"}
              />
              <Text
                className={clsx(
                  "font-kumbhBold text-sm",
                  metrics.effectiveCount > 0 ? "text-white" : "text-gray-400 dark:text-slate-400",
                )}
              >
                Import {metrics.effectiveCount}{" "}
                {importScope === "expenses"
                  ? "Expenses"
                  : importScope === "receivables"
                    ? "Receivables"
                    : "Records"}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* ───────── EDIT TRANSACTION MODAL ───────── */}
      <Modal
        visible={!!editingTxn}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingTxn(null)}
      >
        <KeyboardAvoidingView
          behavior={isIOS ? "padding" : undefined}
          className="flex-1 bg-black/40 justify-end"
        >
          <View className="bg-white dark:bg-[#151D30] rounded-t-[28px] px-5 pt-3 pb-8 max-h-[85vh]">
            <View className="items-center mb-4">
              <View className="w-10 h-1 rounded-full bg-gray-200 dark:bg-[#27344E]" />
            </View>

            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-xl font-kumbhBold text-[#111827] dark:text-slate-50">
                Edit Transaction
              </Text>
              <Pressable
                onPress={() => setEditingTxn(null)}
                className="h-9 w-9 rounded-full bg-gray-100 dark:bg-[#1D263B] items-center justify-center"
              >
                <X size={18} color={colors.iconMuted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Type selector */}
              <Text className="text-xs font-kumbhBold text-[#6B7280] dark:text-slate-400 uppercase mb-2">
                Classification Type
              </Text>
              <View className="flex-row gap-3 mb-4">
                <Pressable
                  onPress={() => setEditType("receivable")}
                  className={clsx(
                    "flex-1 py-3 rounded-2xl items-center border",
                    editType === "receivable"
                      ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400"
                      : "bg-[#F9FAFB] dark:bg-[#1D263B] border-gray-200 dark:border-[#27344E]",
                  )}
                >
                  <Text
                    className={clsx(
                      "text-sm font-kumbhBold",
                      editType === "receivable"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-[#6B7280] dark:text-slate-400",
                    )}
                  >
                    Receivable (Income)
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setEditType("expense")}
                  className={clsx(
                    "flex-1 py-3 rounded-2xl items-center border",
                    editType === "expense"
                      ? "bg-rose-50 dark:bg-rose-950/50 border-rose-400"
                      : "bg-[#F9FAFB] dark:bg-[#1D263B] border-gray-200 dark:border-[#27344E]",
                  )}
                >
                  <Text
                    className={clsx(
                      "text-sm font-kumbhBold",
                      editType === "expense"
                        ? "text-rose-700 dark:text-rose-300"
                        : "text-[#6B7280] dark:text-slate-400",
                    )}
                  >
                    Expense (Debit)
                  </Text>
                </Pressable>
              </View>

              {/* Amount */}
              <Text className="text-xs font-kumbhBold text-[#6B7280] dark:text-slate-400 uppercase mb-1.5">
                Amount (₦)
              </Text>
              <View className="h-14 justify-center bg-[#F9FAFB] dark:bg-[#1D263B] border border-gray-200 dark:border-[#27344E] rounded-2xl px-4 mb-4">
                <CustomTextInput
                  keyboardType="numeric"
                  value={editAmount}
                  onChangeText={setEditAmount}
                />
              </View>

              {/* Narration */}
              <Text className="text-xs font-kumbhBold text-[#6B7280] dark:text-slate-400 uppercase mb-1.5">
                Narration / Description
              </Text>
              <View className="bg-[#F9FAFB] dark:bg-[#1D263B] border border-gray-200 dark:border-[#27344E] rounded-2xl px-4 py-3 mb-4">
                <CustomTextInput
                  multiline
                  numberOfLines={3}
                  value={editNarration}
                  onChangeText={setEditNarration}
                  textAlignVertical="top"
                  style={{ minHeight: 76 }}
                />
              </View>

              {/* Fields for Receivable only */}
              {editType === "receivable" && (
                <>
                  <Text className="text-xs font-kumbhBold text-[#6B7280] dark:text-slate-400 uppercase mb-1.5">
                    Client Name
                  </Text>
                  <View className="h-14 justify-center bg-[#F9FAFB] dark:bg-[#1D263B] border border-gray-200 dark:border-[#27344E] rounded-2xl px-4 mb-4">
                    <CustomTextInput
                      value={editClientName}
                      onChangeText={setEditClientName}
                      placeholder="Client or payer name"
                    />
                  </View>

                  <Text className="text-xs font-kumbhBold text-[#6B7280] dark:text-slate-400 uppercase mb-1.5">
                    Company Name (Optional)
                  </Text>
                  <View className="h-14 justify-center bg-[#F9FAFB] dark:bg-[#1D263B] border border-gray-200 dark:border-[#27344E] rounded-2xl px-4 mb-4">
                    <CustomTextInput
                      value={editCompanyName}
                      onChangeText={setEditCompanyName}
                      placeholder="Company / business entity"
                    />
                  </View>

                  <Text className="text-xs font-kumbhBold text-[#6B7280] dark:text-slate-400 uppercase mb-2">
                    Finance Source
                  </Text>
                  <View className="flex-row flex-wrap gap-2 mb-6">
                    {RECEIVABLE_SOURCE_OPTIONS.map((src) => {
                      const active = editSource === src;
                      return (
                        <Pressable
                          key={src}
                          onPress={() => setEditSource(src)}
                          className={clsx(
                            "px-3.5 py-2 rounded-full border",
                            active
                              ? "bg-[#4C5FAB] border-[#4C5FAB]"
                              : "bg-[#F9FAFB] dark:bg-[#1D263B] border-gray-200 dark:border-[#27344E]",
                          )}
                        >
                          <Text
                            className={clsx(
                              "text-xs font-kumbhBold",
                              active ? "text-white" : "text-[#374151] dark:text-slate-200",
                            )}
                          >
                            {src}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              {/* Save Button */}
              <Pressable
                onPress={handleSaveEdit}
                className="h-14 rounded-2xl bg-[#4C5FAB] items-center justify-center mb-4 active:opacity-90"
              >
                <Text className="text-white font-kumbhBold text-base">
                  Save Changes
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ───────── CONFIRMATION MODAL ───────── */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowConfirmModal(false)}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-5">
          <View className="bg-white dark:bg-[#151D30] rounded-[28px] p-6 w-full max-w-sm border border-gray-100 dark:border-[#243049]">
            <View className="w-14 h-14 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mb-4 self-center">
              <FileSpreadsheet size={26} color="#4C5FAB" />
            </View>

            <Text className="text-xl font-kumbhBold text-[#111827] dark:text-slate-50 text-center mb-2">
              Confirm Statement Import
            </Text>
            <Text className="text-xs font-kumbh text-gray-500 dark:text-slate-400 text-center mb-5">
              You are about to batch-create financial records from this bank
              statement:
            </Text>

            <View className="bg-gray-50 dark:bg-[#1D263B] rounded-2xl p-4 border border-gray-100 dark:border-[#243049] mb-6 space-y-2">
              <View className="flex-row items-center justify-between py-1 border-b border-gray-200 dark:border-[#27344E]">
                <Text className="text-xs font-kumbh text-gray-500 dark:text-slate-400">
                  Import Target:
                </Text>
                <Text className="text-xs font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF]">
                  {importScope === "both"
                    ? "Both"
                    : importScope === "expenses"
                      ? "Expenses Only"
                      : "Receivables Only"}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-1 border-b border-gray-200 dark:border-[#27344E]">
                <Text className="text-xs font-kumbh text-gray-500 dark:text-slate-400">
                  Receivables:
                </Text>
                <Text
                  className={clsx(
                    "text-xs font-kumbhBold",
                    importScope === "expenses"
                      ? "text-gray-400 dark:text-slate-400 line-through"
                      : "text-emerald-700 dark:text-emerald-300",
                  )}
                >
                  {importScope === "expenses"
                    ? `${metrics.receivablesCount} (Skipped by scope)`
                    : `${metrics.receivablesCount} (${NGN(metrics.totalRecAmount)})`}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-1 border-b border-gray-200 dark:border-[#27344E]">
                <Text className="text-xs font-kumbh text-gray-500 dark:text-slate-400">
                  Expenses:
                </Text>
                <Text
                  className={clsx(
                    "text-xs font-kumbhBold",
                    importScope === "receivables"
                      ? "text-gray-400 dark:text-slate-400 line-through"
                      : "text-rose-700 dark:text-rose-300",
                  )}
                >
                  {importScope === "receivables"
                    ? `${metrics.expensesCount} (Skipped by scope)`
                    : `${metrics.expensesCount} (${NGN(metrics.totalExpAmount)})`}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-1 border-b border-gray-200 dark:border-[#27344E]">
                <Text className="text-xs font-kumbh text-gray-500 dark:text-slate-400">
                  Total To Create:
                </Text>
                <Text className="text-xs font-kumbhBold text-[#111827] dark:text-slate-50">
                  {metrics.effectiveCount} records (
                  {NGN(metrics.effectiveAmount)})
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-1">
                <Text className="text-xs font-kumbh text-gray-500 dark:text-slate-400">
                  Excluded / Skipped:
                </Text>
                <Text className="text-xs font-kumbh text-gray-600 dark:text-slate-300">
                  {transactions.length - metrics.effectiveCount}
                </Text>
              </View>
            </View>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setShowConfirmModal(false)}
                disabled={isConfirming}
                className="flex-1 h-12 rounded-2xl border border-gray-300 dark:border-[#334155] items-center justify-center"
              >
                <Text className="text-sm font-kumbhBold text-gray-700 dark:text-slate-200">
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={handleConfirmImport}
                disabled={isConfirming}
                className="flex-1 h-12 rounded-2xl bg-[#4C5FAB] items-center justify-center flex-row gap-2"
              >
                {isConfirming ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-sm font-kumbhBold text-white">
                    Confirm
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ───────── STEP 4: SUCCESS SUMMARY VIEW ───────── */}
      {step === "success" && confirmedSummary && (
        <View className="flex-1 items-center justify-center px-6">
          <View className="w-20 h-20 rounded-2xl bg-emerald-100 dark:bg-emerald-900/50 items-center justify-center mb-6">
            <CheckCircle2 size={42} color="#059669" />
          </View>

          <Text className="text-2xl font-kumbhBold text-[#111827] dark:text-slate-50 text-center mb-2">
            Import Successful!
          </Text>
          <Text className="text-sm font-kumbh text-[#6B7280] dark:text-slate-400 text-center mb-8">
            The bank statement transactions have been saved directly to your
            Finance section.
          </Text>

          {/* Summary Cards */}
          <View className="w-full bg-white dark:bg-[#151D30] rounded-[28px] p-5 border border-gray-100 dark:border-[#243049] mb-8">
            {confirmedSummary.importScope && (
              <View className="flex-row items-center justify-between py-2 border-b border-gray-100 dark:border-[#243049]">
                <Text className="text-sm font-kumbh text-gray-600 dark:text-slate-300">
                  Import Scope
                </Text>
                <Text className="text-xs font-kumbhBold text-[#4C5FAB] dark:text-[#93A8FF] uppercase">
                  {confirmedSummary.importScope === "both"
                    ? "Both"
                    : confirmedSummary.importScope === "expenses"
                      ? "Expenses Only"
                      : "Receivables Only"}
                </Text>
              </View>
            )}

            <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100 dark:border-[#243049]">
              <Text className="text-sm font-kumbh text-gray-600 dark:text-slate-300">
                Total Imported
              </Text>
              <Text className="text-sm font-kumbhBold text-[#111827] dark:text-slate-50">
                {confirmedSummary.totalImported} records
              </Text>
            </View>

            <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100 dark:border-[#243049]">
              <View className="flex-row items-center gap-2">
                <View className="w-3 h-3 rounded-full bg-emerald-500" />
                <Text className="text-sm font-kumbh text-gray-600 dark:text-slate-300">
                  Receivables Added
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-sm font-kumbhBold text-emerald-700 dark:text-emerald-300">
                  {confirmedSummary.receivablesCount} records
                </Text>
                <Text className="text-xs font-kumbh text-gray-400 dark:text-slate-400">
                  {NGN(confirmedSummary.totalReceivableAmount)}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100 dark:border-[#243049]">
              <View className="flex-row items-center gap-2">
                <View className="w-3 h-3 rounded-full bg-rose-500" />
                <Text className="text-sm font-kumbh text-gray-600 dark:text-slate-300">
                  Expenses Added
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-sm font-kumbhBold text-rose-700 dark:text-rose-300">
                  {confirmedSummary.expensesCount} records
                </Text>
                <Text className="text-xs font-kumbh text-gray-400 dark:text-slate-400">
                  {NGN(confirmedSummary.totalExpenseAmount)}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center justify-between py-2.5">
              <Text className="text-sm font-kumbh text-gray-600 dark:text-slate-300">
                Skipped (Excluded)
              </Text>
              <Text className="text-sm font-kumbh text-gray-500 dark:text-slate-400">
                {confirmedSummary.excludedCount} records
              </Text>
            </View>
          </View>

          {/* Back to Finance Button */}
          <Pressable
            onPress={() => router.replace("/(admin)/finance")}
            className="w-full h-14 rounded-2xl bg-[#4C5FAB] items-center justify-center shadow-sm"
          >
            <Text className="text-white font-kumbhBold text-base">
              Go to Finance
            </Text>
          </Pressable>
        </View>
      )}

      {/* ───────── SCOPE DROPDOWN MODAL ───────── */}
      <Modal
        visible={showScopeMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowScopeMenu(false)}
      >
        <Pressable
          className="flex-1 bg-black/20"
          onPress={() => setShowScopeMenu(false)}
        >
          <SafeAreaView edges={["top", "right"]} className="flex-1">
            <View className="items-end px-5 pt-12">
              <Pressable
                onPress={(e) => e.stopPropagation()}
                className="w-64 bg-white dark:bg-[#151D30] rounded-2xl p-2 shadow-2xl border border-gray-100 dark:border-[#243049]"
              >
                <Text className="text-[10px] font-kumbhBold text-gray-400 dark:text-slate-400 uppercase tracking-wider px-3 py-1.5">
                  Import Filter
                </Text>

                {/* Option 1: Both */}
                <Pressable
                  onPress={() => {
                    setImportScope("both");
                    setShowScopeMenu(false);
                  }}
                  className={clsx(
                    "flex-row items-center justify-between px-3 py-2.5 rounded-xl",
                    importScope === "both"
                      ? "bg-[#4C5FAB]/10 dark:bg-[#4C5FAB]/25"
                      : "active:bg-gray-50",
                  )}
                >
                  <View className="flex-row items-center gap-2.5">
                    <View className="w-7 h-7 rounded-lg bg-[#4C5FAB]/10 dark:bg-[#4C5FAB]/25 items-center justify-center">
                      <ArrowUpDown size={15} color="#4C5FAB" />
                    </View>
                    <View>
                      <Text
                        className={clsx(
                          "text-xs font-kumbhBold",
                          importScope === "both"
                            ? "text-[#4C5FAB] dark:text-[#93A8FF]"
                            : "text-gray-800 dark:text-slate-100",
                        )}
                      >
                        Import Both
                      </Text>
                      <Text className="text-[10px] font-kumbh text-gray-400 dark:text-slate-400">
                        Receivables & Expenses
                      </Text>
                    </View>
                  </View>
                  {importScope === "both" && (
                    <Check size={14} color="#4C5FAB" />
                  )}
                </Pressable>

                {/* Option 2: Expenses Only */}
                <Pressable
                  onPress={() => {
                    setImportScope("expenses");
                    setShowScopeMenu(false);
                  }}
                  className={clsx(
                    "flex-row items-center justify-between px-3 py-2.5 rounded-xl mt-1",
                    importScope === "expenses"
                      ? "bg-rose-50 dark:bg-rose-950/50"
                      : "active:bg-gray-50",
                  )}
                >
                  <View className="flex-row items-center gap-2.5">
                    <View className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-900/50 items-center justify-center">
                      <ArrowUpRight size={15} color="#E11D48" />
                    </View>
                    <View>
                      <Text
                        className={clsx(
                          "text-xs font-kumbhBold",
                          importScope === "expenses"
                            ? "text-rose-700 dark:text-rose-300"
                            : "text-gray-800 dark:text-slate-100",
                        )}
                      >
                        Expenses Only
                      </Text>
                      <Text className="text-[10px] font-kumbh text-gray-400 dark:text-slate-400">
                        Money out (Debits)
                      </Text>
                    </View>
                  </View>
                  {importScope === "expenses" && (
                    <Check size={14} color="#E11D48" />
                  )}
                </Pressable>

                {/* Option 3: Receivables Only */}
                <Pressable
                  onPress={() => {
                    setImportScope("receivables");
                    setShowScopeMenu(false);
                  }}
                  className={clsx(
                    "flex-row items-center justify-between px-3 py-2.5 rounded-xl mt-1",
                    importScope === "receivables"
                      ? "bg-emerald-50 dark:bg-emerald-950/50"
                      : "active:bg-gray-50",
                  )}
                >
                  <View className="flex-row items-center gap-2.5">
                    <View className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 items-center justify-center">
                      <ArrowDownLeft size={15} color="#059669" />
                    </View>
                    <View>
                      <Text
                        className={clsx(
                          "text-xs font-kumbhBold",
                          importScope === "receivables"
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-gray-800 dark:text-slate-100",
                        )}
                      >
                        Receivables Only
                      </Text>
                      <Text className="text-[10px] font-kumbh text-gray-400 dark:text-slate-400">
                        Money in (Credits)
                      </Text>
                    </View>
                  </View>
                  {importScope === "receivables" && (
                    <Check size={14} color="#059669" />
                  )}
                </Pressable>
              </Pressable>
            </View>
          </SafeAreaView>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
