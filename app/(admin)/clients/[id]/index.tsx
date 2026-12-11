import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import {
    CalendarDays,
    ClipboardCheck,
    FileText,
    Pencil,
    Plus,
    Share2,
    Trash2,
} from "lucide-react-native";
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Linking,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as XLSX from "xlsx";

import { api } from "@/api/axios";
import { useAppTheme } from "@/hooks/useAppTheme";
import DatePickerModal from "@/components/admin/DatePickerModal";
import FieldSelectMenu from "@/components/common/FieldSelectMenu";
import HeaderOverflowMenu from "@/components/common/HeaderOverflowMenu";

import { selectAdminUsers } from "@/redux/admin/admin.slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import { CustomTextInput } from "@/components/ui/CustomInput";
import {
    makeSelectClientById,
    selectClientDetailLoading,
    selectClientMutationLoading,
} from "@/redux/client/client.selectors";
import {
    deleteClient,
    fetchClientById,
    updateClient,
} from "@/redux/client/client.thunks";
import type { Client } from "@/redux/client/client.types";
import { birthdayInputFromDate, birthdayPickerDate } from "@/utils/birthday";

type AdminUser = {
    _id: string;
    email: string;
    source?:
        | "Lujo heights"
        | "Boing"
        | "Moses Okoh"
        | "TMI"
        | "Private jet"
        | string;
    phoneNumber?: string;
    fullname?: string;
    username?: string;
    role:
        | "client"
        | "staff"
        | "supervisor"
        | "clientservice"
        | "admin"
        | "super-admin";
    isSuspended?: boolean;
    createdAt?: string;
    projectName?: string;
    industry?: string;
    staffSize?: number | string;
    description?: string;
    problems?: string;
    strength?: string;
    opportunities?: string;
    weakness?: string;
    threats?: string;
    engagement?: string;
    deliverables?: string;
    payableAmount?: number;
    status?:
        | "active"
        | "pending"
        | "closed"
        | "current"
        | "completed"
        | "past"
        | "Active";
};

type ApiStatus = "active" | "pending" | "closed";
type BaseUser = AdminUser & { statusApi: ApiStatus };
type ClientNote = NonNullable<Client["notes"]>[number];

const BG_INPUT = "#FFFFFF";
const BORDER = "#E5E7EB";
const PRIMARY = "#4C5FAB";
const DOCUMENT_TYPES: string[] = ["application/pdf"];

const STATUS_OPTIONS: {
    value: ApiStatus;
    label: "Active" | "Pending" | "Closed";
}[] = [
    { value: "active", label: "Active" },
    { value: "pending", label: "Pending" },
    { value: "closed", label: "Closed" },
];

const normalizeApiStatus = (status?: unknown): ApiStatus => {
    const s = String(status ?? "").toLowerCase();
    if (s === "active" || s === "current") return "active";
    if (s === "closed" || s === "completed" || s === "past") {
        return "closed";
    }
    return "pending";
};

const STAFF_SIZE_OPTIONS = [
    { label: "0-5", value: 5 },
    { label: "5-20", value: 20 },
    { label: "20-100", value: 100 },
    { label: "100-150", value: 150 },
    { label: "150+", value: 151 },
];

const SOURCE_OPTIONS = [
    { label: "Lujo heights", value: "Lujo heights" },
    { label: "Boing", value: "Boing" },
    { label: "Moses Okoh", value: "Moses Okoh" },
    { label: "TMI", value: "TMI" },
    { label: "Private jet", value: "Private jet" },
    { label: "Others", value: "Others" },
] as const;

type SourceType = (typeof SOURCE_OPTIONS)[number]["value"] | "";

const normalizeSource = (value?: unknown): SourceType => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) {
        return "";
    }
    const directMatch = SOURCE_OPTIONS.find(
        (option) =>
            option.value.toLowerCase() === trimmed.toLowerCase() &&
            option.value !== "Others",
    );
    return directMatch ? (directMatch.value as SourceType) : "Others";
};

const normalizeSourceOther = (value?: unknown): string => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) {
        return "";
    }
    const isKnownSource = SOURCE_OPTIONS.some(
        (option) =>
            option.value !== "Others" &&
            option.value.toLowerCase() === trimmed.toLowerCase(),
    );
    return isKnownSource ? "" : trimmed;
};

const INDUSTRY_OPTIONS = [
    { label: "Technology", value: "Technology" },
    { label: "Healthcare", value: "Healthcare" },
    { label: "Finance", value: "Finance" },
    { label: "Education", value: "Education" },
    { label: "Retail", value: "Retail" },
    { label: "Manufacturing", value: "Manufacturing" },
    { label: "Real Estate", value: "Real Estate" },
    { label: "Transportation", value: "Transportation" },
    { label: "Energy", value: "Energy" },
    { label: "Agriculture", value: "Agriculture" },
    { label: "Construction", value: "Construction" },
    { label: "Hospitality", value: "Hospitality" },
    { label: "Entertainment", value: "Entertainment" },
    { label: "Telecommunications", value: "Telecommunications" },
    { label: "Automotive", value: "Automotive" },
    { label: "Food & Beverage", value: "Food & Beverage" },
    { label: "Pharmaceuticals", value: "Pharmaceuticals" },
    { label: "Consulting", value: "Consulting" },
    { label: "Legal Services", value: "Legal Services" },
    { label: "Non-Profit", value: "Non-Profit" },
    { label: "Government", value: "Government" },
    { label: "Other", value: "Other" },
];

const toUiLabel = (s?: ApiStatus) =>
    STATUS_OPTIONS.find((x) => x.value === s)?.label ?? "Pending";

function escapeHtml(input?: string | number | null) {
    if (input === null || input === undefined) return "";
    return String(input)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function FieldLabel({ children }: { children: React.ReactNode }) {
    return (
        <Text className="font-kumbhBold text-[12px] text-[#374151] dark:text-slate-200 mb-1.5">
            {children}
        </Text>
    );
}

function Input({
    value,
    onChangeText,
    placeholder = "—",
    multiline = false,
    keyboardType,
    onBlur,
    onFocus,
}: {
    value?: string | number | null;
    onChangeText: (t: string) => void;
    placeholder?: string;
    multiline?: boolean;
    keyboardType?: React.ComponentProps<typeof TextInput>["keyboardType"];
    onBlur?: () => void;
    onFocus?: () => void;
}) {
    return (
        <View
            className={`rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-3.5 ${
                multiline ? "py-2.5" : "h-12 justify-center"
            }`}
            style={{
                minHeight: multiline ? 76 : undefined,
            }}
        >
            <CustomTextInput
                value={value == null ? "" : String(value)}
                onChangeText={onChangeText}
                onBlur={onBlur}
                onFocus={onFocus}
                placeholder={placeholder}
                multiline={multiline}
                keyboardType={keyboardType}
                textAlignVertical={multiline ? "top" : "center"}
                className={multiline ? "w-full min-h-[54px]" : "h-full w-full"}
            />
        </View>
    );
}

function SectionCard({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <View className="mt-3 rounded-[20px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] p-3.5">
            <Text className="font-kumbhBold text-[11px] uppercase tracking-[1.2px] text-[#6B7280] dark:text-slate-400 mb-2.5">
                {title}
            </Text>
            {children}
        </View>
    );
}

function TwoCol({ children }: { children: React.ReactNode }) {
    return (
        <View className="flex-row" style={{ gap: 10 }}>
            {children}
        </View>
    );
}

function formatMoneyNaira(v?: number) {
    if (typeof v !== "number" || !isFinite(v)) return "₦ 0.00";
    try {
        return (
            "₦ " +
            new Intl.NumberFormat("en-NG", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            }).format(v)
        );
    } catch {
        return `₦ ${v.toFixed(2)}`;
    }
}

function moneyToInput(v?: number) {
    if (typeof v !== "number" || !isFinite(v)) return "0.00";
    return v.toFixed(2);
}

function formatGroupedMoneyInput(input: string) {
    const n = parseMoney(input);
    try {
        return new Intl.NumberFormat("en-NG", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(n);
    } catch {
        return n.toFixed(2);
    }
}

function sanitizeMoneyInput(input: string) {
    const cleaned = input.replace(/[^\d.]/g, "");
    const [whole = "", ...rest] = cleaned.split(".");
    if (rest.length === 0) return whole;
    return `${whole}.${rest.join("").slice(0, 2)}`;
}

function parseMoney(input: string): number {
    const cleaned = input.replace(/[^\d.]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
}
function formatDate(d?: string) {
    if (!d) return "—";
    try {
        return new Date(d).toLocaleDateString();
    } catch {
        return d;
    }
}

function toIsoDateInput(d?: string) {
    if (!d) return "";
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return "";
    return dt.toISOString().slice(0, 10);
}

function toIsoDateOrUndefined(input?: string) {
    const raw = String(input ?? "").trim();
    if (!raw) return undefined;
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return undefined;
    return dt.toISOString();
}

function parseDateOrNow(input?: string) {
    const dt = input ? new Date(input) : new Date();
    return Number.isNaN(dt.getTime()) ? new Date() : dt;
}

const INDUSTRY_VALUES = new Set(INDUSTRY_OPTIONS.map((opt) => opt.value));
function resolveIndustrySelection(value?: string) {
    const trimmed = value?.trim() ?? "";
    if (!trimmed) return { selection: "", other: "" };
    if (INDUSTRY_VALUES.has(trimmed) && trimmed !== "Other") {
        return { selection: trimmed, other: "" };
    }
    return { selection: "Other", other: trimmed === "Other" ? "" : trimmed };
}

const extractPublicIdFromUrl = (url?: string) => {
    if (!url) return null;
    try {
        const uploadIndex = url.indexOf("/upload/");
        if (uploadIndex === -1) return null;

        const after = url.substring(uploadIndex + "/upload/".length);
        const parts = after.split("/");
        if (parts[0]?.startsWith("v") && /^v\d+$/.test(parts[0])) {
            parts.shift();
        }

        let publicId = parts.join("/").split("?")[0];
        publicId = publicId.replace(/\.[^/.]+$/, "");

        try {
            publicId = decodeURIComponent(publicId);
        } catch {
            // keep raw value
        }

        return publicId || null;
    } catch {
        return null;
    }
};

export default function ClientDetails() {
    const router = useRouter();
    const { isDark, colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const isIOS = Platform.OS === "ios";

    const { id } = useLocalSearchParams<{ id: string }>();
    const dispatch = useAppDispatch();

    const users = useAppSelector(selectAdminUsers);

    const selectClient = useMemo(
        () => (id ? makeSelectClientById(String(id)) : () => null),
        [id],
    );
    const clientFromStore = useAppSelector(selectClient) as Client | null;
    const documentLink = clientFromStore?.document;

    const detailLoading = useAppSelector(selectClientDetailLoading);
    const mutationLoading = useAppSelector(selectClientMutationLoading);

    const lastFetchRef = useRef<number>(0);
    useEffect(() => {
        if (!id) return;
        const now = Date.now();
        const STALE_MS = 30_000;
        if (clientFromStore && now - lastFetchRef.current < STALE_MS) return;
        lastFetchRef.current = now;
        dispatch(fetchClientById(String(id)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dispatch, id]);

    const fallbackUser: BaseUser = {
        _id: String(id ?? "unknown"),
        email: "unknown@example.com",
        phoneNumber: "",
        fullname: "Unknown User",
        username: "unknown",
        role: "client",
        isSuspended: false,
        createdAt: new Date().toISOString(),
        projectName: "Ogba  Milk App",
        source: "",
        industry: "Food",
        staffSize: 12,
        description: "All good",
        problems: "A lot",
        strength: "unknown",
        opportunities: "unknown",
        weakness: "unknown",
        threats: "unknown",
        engagement: "Core Consulting",
        deliverables: "UI Screens",
        payableAmount: 240573.04,
        status: "pending",
        statusApi: "pending",
    };

    const baseUser = useMemo<BaseUser>(() => {
        if (clientFromStore) {
            return {
                _id: clientFromStore._id,
                email: (clientFromStore as any).email ?? "",
                phoneNumber: (clientFromStore as any).phoneNumber ?? "",
                fullname: clientFromStore.name,
                username: clientFromStore.name,
                role: "client",
                isSuspended: false,
                createdAt: clientFromStore.createdAt,
                projectName: clientFromStore.projectName,
                source: String((clientFromStore as any).source ?? ""),
                dateOfBirth: clientFromStore.dateOfBirth,
                industry: clientFromStore.industry,
                staffSize: clientFromStore.staffSize,
                description: clientFromStore.description,
                problems: clientFromStore.problems,
                strength: clientFromStore.strength,
                weakness: clientFromStore.weakness,
                opportunities: clientFromStore.opportunities,
                threats: clientFromStore.threats,
                engagement: clientFromStore.engagement,
                deliverables: clientFromStore.deliverables,
                payableAmount: clientFromStore.payableAmount,
                status: normalizeApiStatus(clientFromStore.status),
                statusApi: normalizeApiStatus(clientFromStore.status),
            };
        }
        if (id) {
            const fromAdmin = users.find((u: any) => u._id === id);
            if (fromAdmin) {
                return {
                    ...(fromAdmin as AdminUser),
                    statusApi: normalizeApiStatus(fromAdmin.status),
                } as BaseUser;
            }
        }
        return fallbackUser;
    }, [clientFromStore, users, id]);
    const resolvedIndustry = useMemo(
        () => resolveIndustrySelection(baseUser.industry),
        [baseUser.industry],
    );

    const [name, setName] = useState(
        baseUser.fullname || baseUser.username || baseUser.email || "",
    );
    const [email, setEmail] = useState(baseUser.email ?? "");
    const [phoneNumber, setPhoneNumber] = useState(baseUser.phoneNumber ?? "");
    const [dateOfBirth, setDateOfBirth] = useState(
        toIsoDateInput((clientFromStore?.dateOfBirth ?? (baseUser as any)?.dateOfBirth) || ""),
    );

    const [projectName, setProjectName] = useState(baseUser.projectName ?? "");
    const [source, setSource] = useState<SourceType>(
        normalizeSource(baseUser.source),
    );
    const [sourceOther, setSourceOther] = useState(
        normalizeSourceOther(baseUser.source),
    );
    const [industry, setIndustry] = useState(resolvedIndustry.selection);
    const [industryOther, setIndustryOther] = useState(resolvedIndustry.other);
    const [staffSize, setstaffSize] = useState(
        String(baseUser.staffSize ?? ""),
    );
    const [description, setDescription] = useState(baseUser.description ?? "");
    const [problems, setProblems] = useState(baseUser.problems ?? "");
    const [strength, setStrength] = useState(baseUser.strength ?? "");
    const [opportunities, setOpportunities] = useState(
        baseUser.opportunities ?? "",
    );
    const [weakness, setWeakness] = useState(baseUser.weakness ?? "");
    const [threats, setThreats] = useState(baseUser.threats ?? "");
    const [engagement, setEngagement] = useState(baseUser.engagement ?? "");
    const [deliverables, setDeliverables] = useState(
        baseUser.deliverables ?? "",
    );
    const [payable, setPayable] = useState(
        moneyToInput(baseUser.payableAmount),
    );
    const [payableFocused, setPayableFocused] = useState(false);
    const [statusApi, setStatusApi] = useState<ApiStatus>(baseUser.statusApi);
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const [documentName, setDocumentName] = useState("");
    const [documentFile, setDocumentFile] = useState<{
        uri: string;
        name: string;
        type?: string;
    } | null>(null);
    const [uploadingDocument, setUploadingDocument] = useState(false);
    const [documentRemoved, setDocumentRemoved] = useState(false);
    const [showJoinedDatePicker, setShowJoinedDatePicker] = useState(false);
    const [showBirthdayDatePicker, setShowBirthdayDatePicker] = useState(false);
    const [activeTab, setActiveTab] = useState<"details" | "notes">("details");
    const [clientNotes, setClientNotes] = useState<ClientNote[]>(
        clientFromStore?.notes ?? [],
    );
    const [noteTitle, setNoteTitle] = useState("");
    const [noteDescription, setNoteDescription] = useState("");
    const [savingNote, setSavingNote] = useState(false);
    const [exportingNotes, setExportingNotes] = useState(false);
    const [editingNoteIndex, setEditingNoteIndex] = useState<number | null>(
        null,
    );
    const [showNoteModal, setShowNoteModal] = useState(false);
    const closeNoteModal = useCallback(() => {
        if (savingNote) return;
        setShowNoteModal(false);
        setEditingNoteIndex(null);
        setNoteTitle("");
        setNoteDescription("");
    }, [savingNote]);
    const effectiveSource =
        source === "Others" ? sourceOther.trim() : source.trim();
    const effectiveIndustry =
        industry === "Other" ? industryOther.trim() : industry.trim();
    const documentLabel =
        documentName ||
        (documentLink ? documentLink.split("/").pop() : undefined) ||
        "No document uploaded";
    const [joined, setJoined] = useState(toIsoDateInput(baseUser.createdAt));
    const [joinedPickerDate, setJoinedPickerDate] = useState<Date>(
        parseDateOrNow(baseUser.createdAt),
    );

    const handleSaveDocument = useCallback(async () => {
        if (!documentLink && !documentFile) return;
        try {
            if (Platform.OS === "web") {
                if (documentLink) {
                    await Linking.openURL(documentLink);
                }
                return;
            }

            const safeName =
                documentName ||
                documentFile?.name ||
                (documentLink
                    ? documentLink.split("/").pop()
                    : "document.pdf") ||
                "document.pdf";
            const filename = safeName.toLowerCase().endsWith(".pdf")
                ? safeName
                : `${safeName}.pdf`;
            const dest = `${FileSystem.cacheDirectory}${filename}`;

            if (documentFile?.uri) {
                await FileSystem.copyAsync({
                    from: documentFile.uri,
                    to: dest,
                });
            } else if (documentLink) {
                await FileSystem.downloadAsync(documentLink, dest);
            }

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(dest, {
                    UTI: "com.adobe.pdf",
                    mimeType: "application/pdf",
                    dialogTitle: "Save document",
                });
            } else {
                Alert.alert(
                    "Sharing unavailable",
                    "Sharing is not available on this device.",
                );
            }
        } catch {
            Alert.alert("Unable to save document", "Please try again.");
        }
    }, [documentFile, documentLink, documentName]);

    const handleAttachDocument = useCallback(async () => {
        if (uploadingDocument) return;
        setUploadingDocument(true);
        try {
            const res = await DocumentPicker.getDocumentAsync({
                copyToCacheDirectory: true,
                type: DOCUMENT_TYPES,
            });
            if (res.canceled) return;
            const asset = res.assets?.[0];
            if (!asset) return;

            const name = asset.name ?? `document_${Date.now()}.pdf`;
            setDocumentFile({
                uri: asset.uri,
                name,
                type: asset.mimeType ?? "application/pdf",
            });
            setDocumentName(name);
            setDocumentRemoved(false);
        } catch {
            Alert.alert(
                "Upload failed",
                "Unable to attach document. Please try again.",
            );
        } finally {
            setUploadingDocument(false);
        }
    }, [uploadingDocument]);

    const handleDeleteDocument = useCallback(() => {
        if (!id || (!documentLink && !documentFile)) return;

        Alert.alert(
            "Delete Document",
            "Are you sure you want to delete this document? This cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            if (documentLink) {
                                const publicId =
                                    extractPublicIdFromUrl(documentLink);
                                if (publicId) {
                                    await api.post("/upload/delete", {
                                        publicId,
                                    });
                                }

                                await dispatch(
                                    updateClient({
                                        id: String(id),
                                        body: {
                                            document: null,
                                            documentUrl: null,
                                        },
                                    }),
                                ).unwrap();
                            }

                            setDocumentFile(null);
                            setDocumentName("");
                            setDocumentRemoved(false);
                            Alert.alert(
                                "Deleted",
                                "Document deleted successfully.",
                            );
                        } catch (err: any) {
                            Alert.alert(
                                "Delete failed",
                                err?.message || "Unable to delete document.",
                            );
                        }
                    },
                },
            ],
        );
    }, [id, documentLink, documentFile, dispatch]);

    const handleShareClientPdf = useCallback(async () => {
        const displayName = name.trim() || baseUser.fullname || "Client";
        const safeProjectName = projectName.trim() || "Untitled Project";
        const payableAmount = parseMoney(payable);
        const generatedAt = new Date();
        const joinedLabel = formatDate(toIsoDateOrUndefined(joined));

        const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Client Detail Report</title>
<style>
  body {
    font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Inter, "Helvetica Neue", Arial, sans-serif;
    background: #eef2ff;
    color: #111827;
    margin: 0;
  }
  .page {
    width: 100%;
    padding: 32px 24px 48px;
  }
  .report-surface {
    max-width: 980px;
    margin: 0 auto;
    background: #fff;
    border-radius: 32px;
    padding: 32px;
    box-shadow: 0 25px 60px rgba(15, 23, 42, 0.15);
  }
  .report-header {
    display: flex;
    justify-content: space-between;
    gap: 24px;
    align-items: flex-start;
  }
  .h1 {
    font-size: 26px;
    margin: 0;
    font-weight: 700;
  }
  .brand-subtitle {
    margin-top: 4px;
    color: #6b7280;
    font-size: 14px;
  }
  .header-chips {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: flex-end;
  }
  .chip {
    border-radius: 999px;
    padding: 6px 14px;
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    background: #eef2ff;
    color: #312e81;
  }
  .chip.subtle {
    background: #f3f4f6;
    color: #4b5563;
  }
  .report-meta {
    margin-top: 24px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 12px 20px;
    font-size: 13px;
    color: #475467;
  }
  .stat-grid {
    margin-top: 24px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 14px;
  }
  .stat-card {
    border: 1px solid #e5e7eb;
    border-radius: 20px;
    padding: 16px;
    background: #f9fafb;
  }
  .stat-card .label {
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #6b7280;
  }
  .stat-card .value {
    margin-top: 8px;
    font-size: 22px;
    font-weight: 700;
    color: #111827;
  }
  .section {
    margin-top: 30px;
  }
  .section-heading {
    font-weight: 600;
    font-size: 16px;
    margin-bottom: 12px;
  }
  .table-wrapper {
    border-radius: 18px;
    overflow: hidden;
    border: 1px solid #e5e7eb;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }
  thead {
    background: #111827;
    color: #fff;
  }
  th {
    padding: 12px;
    text-align: left;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  td {
    padding: 11px 12px;
    border-bottom: 1px solid #e5e7eb;
    color: #1f2937;
    vertical-align: top;
  }
  tbody tr:nth-child(odd) {
    background: #f8fafc;
  }
  .k {
    width: 33%;
    font-weight: 600;
    color: #0f172a;
  }
  .footer {
    margin-top: 32px;
    font-size: 11px;
    color: #6b7280;
    letter-spacing: 0.08em;
    text-align: right;
  }
</style>
</head>
<body>
  <div class="page">
    <div class="report-surface">
      <div class="report-header">
        <div>
          <div class="h1">Client Detail Report</div>
          <div class="brand-subtitle">${escapeHtml(displayName)} • ${escapeHtml(
              safeProjectName,
          )}</div>
        </div>
        <div class="header-chips">
          <div class="chip">HEXAVIA</div>
          <div class="chip subtle">${escapeHtml(toUiLabel(statusApi))}</div>
        </div>
      </div>

                <div class="report-meta">
        <div><strong>Generated:</strong> ${escapeHtml(
            generatedAt.toLocaleDateString(),
        )}</div>
                <div><strong>Joined:</strong> ${escapeHtml(joinedLabel)}</div>
        <div><strong>Email:</strong> ${escapeHtml(email || "—")}</div>
        <div><strong>Phone:</strong> ${escapeHtml(phoneNumber || "—")}</div>
      </div>

      <div class="stat-grid">
        <div class="stat-card">
          <div class="label">Industry</div>
          <div class="value">${escapeHtml(effectiveIndustry || "—")}</div>
        </div>
        <div class="stat-card">
          <div class="label">Staff Size</div>
          <div class="value">${escapeHtml(staffSize || "—")}</div>
        </div>
        <div class="stat-card">
          <div class="label">Payable Amount</div>
          <div class="value">${escapeHtml(formatMoneyNaira(payableAmount))}</div>
        </div>
      </div>

      <div class="section">
        <div class="section-heading">Client Information</div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr><th>Field</th><th>Value</th></tr>
            </thead>
            <tbody>
              <tr><td class="k">Name</td><td>${escapeHtml(displayName)}</td></tr>
              <tr><td class="k">Project Name</td><td>${escapeHtml(
                  safeProjectName,
              )}</td></tr>
              <tr><td class="k">Status</td><td>${escapeHtml(
                  toUiLabel(statusApi),
              )}</td></tr>
              <tr><td class="k">Industry</td><td>${escapeHtml(
                  effectiveIndustry || "—",
              )}</td></tr>
              <tr><td class="k">Staff Size</td><td>${escapeHtml(
                  staffSize || "—",
              )}</td></tr>
              <tr><td class="k">Description</td><td>${escapeHtml(
                  description || "—",
              )}</td></tr>
              <tr><td class="k">Problems Faced</td><td>${escapeHtml(
                  problems || "—",
              )}</td></tr>
              <tr><td class="k">Strengths</td><td>${escapeHtml(
                  strength || "—",
              )}</td></tr>
              <tr><td class="k">Weakness</td><td>${escapeHtml(
                  weakness || "—",
              )}</td></tr>
              <tr><td class="k">Opportunities</td><td>${escapeHtml(
                  opportunities || "—",
              )}</td></tr>
              <tr><td class="k">Threats</td><td>${escapeHtml(
                  threats || "—",
              )}</td></tr>
              <tr><td class="k">Engagement Offered</td><td>${escapeHtml(
                  engagement || "—",
              )}</td></tr>
              <tr><td class="k">Deliverables</td><td>${escapeHtml(
                  deliverables || "—",
              )}</td></tr>
              <tr><td class="k">Document</td><td>${escapeHtml(
                  documentLink || "No document uploaded",
              )}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="footer">Hexavia • Auto-generated client report</div>
    </div>
  </div>
</body>
</html>`;

        setIsGeneratingPdf(true);
        try {
            if (Platform.OS === "web") {
                await Print.printAsync({ html });
                return;
            }

            const file = await Print.printToFileAsync({ html });
            const canShare = await Sharing.isAvailableAsync();

            if (!canShare) {
                Alert.alert(
                    "Share unavailable",
                    "Sharing is not available on this device.",
                );
                return;
            }

            const dialogTitle = `Client Report - ${displayName}`;
            await Sharing.shareAsync(file.uri, {
                UTI: "com.adobe.pdf",
                mimeType: "application/pdf",
                dialogTitle,
            });
        } catch (err: any) {
            Alert.alert(
                "Share failed",
                err?.message ?? "Unable to generate PDF.",
            );
        } finally {
            setIsGeneratingPdf(false);
        }
    }, [
        baseUser.fullname,
        deliverables,
        description,
        documentLink,
        effectiveIndustry,
        email,
        engagement,
        joined,
        name,
        opportunities,
        payable,
        phoneNumber,
        problems,
        projectName,
        staffSize,
        statusApi,
        strength,
        threats,
        weakness,
    ]);

    const dirty = useMemo(() => {
        const basePay = moneyToInput(baseUser.payableAmount);
        const baseName =
            baseUser.fullname || baseUser.username || baseUser.email || "";
        const baseEmail = baseUser.email ?? "";
        const basePhone = baseUser.phoneNumber ?? "";
        const baseDateOfBirth = toIsoDateInput(
            (clientFromStore?.dateOfBirth ?? (baseUser as any)?.dateOfBirth) || "",
        );
        const baseSource = String(baseUser.source ?? "").trim();
        const baseIndustry = (baseUser.industry ?? "").trim();
        const baseJoined = toIsoDateInput(baseUser.createdAt);

        return (
            name !== baseName ||
            email !== baseEmail ||
            phoneNumber !== basePhone ||
            dateOfBirth !== baseDateOfBirth ||
            effectiveSource !== baseSource ||
            projectName !== (baseUser.projectName ?? "") ||
            effectiveIndustry !== baseIndustry ||
            staffSize !== String(baseUser.staffSize ?? "") ||
            description !== (baseUser.description ?? "") ||
            problems !== (baseUser.problems ?? "") ||
            strength !== (baseUser.strength ?? "") ||
            weakness !== (baseUser.weakness ?? "") ||
            opportunities !== (baseUser.opportunities ?? "") ||
            threats !== (baseUser.threats ?? "") ||
            engagement !== (baseUser.engagement ?? "") ||
            deliverables !== (baseUser.deliverables ?? "") ||
            payable !== basePay ||
            statusApi !== baseUser.statusApi ||
            joined !== baseJoined ||
            documentRemoved ||
            !!documentFile
        );
    }, [
        baseUser,
        name,
        email,
        phoneNumber,
        effectiveSource,
        projectName,
        effectiveIndustry,
        dateOfBirth,
        staffSize,
        description,
        problems,
        strength,
        weakness,
        opportunities,
        threats,
        engagement,
        deliverables,
        payable,
        statusApi,
        joined,
        documentRemoved,
        documentFile,
    ]);

    useEffect(() => {
        setName(baseUser.fullname || baseUser.username || baseUser.email || "");
        setProjectName(baseUser.projectName ?? "");
        setEmail(baseUser.email ?? "");
        setPhoneNumber(baseUser.phoneNumber ?? "");
        setDateOfBirth(
            toIsoDateInput((clientFromStore?.dateOfBirth ?? (baseUser as any)?.dateOfBirth) || ""),
        );
        setSource(normalizeSource(baseUser.source));
        setSourceOther(normalizeSourceOther(baseUser.source));
        setIndustry(resolvedIndustry.selection);
        setIndustryOther(resolvedIndustry.other);
        setstaffSize(String(baseUser.staffSize ?? ""));
        setDescription(baseUser.description ?? "");
        setProblems(baseUser.problems ?? "");
        setStrength(baseUser.strength ?? "");
        setWeakness(baseUser.weakness ?? "");
        setOpportunities(baseUser.opportunities ?? "");
        setThreats(baseUser.threats ?? "");
        setEngagement(baseUser.engagement ?? "");
        setDeliverables(baseUser.deliverables ?? "");
        setPayable(moneyToInput(baseUser.payableAmount));
        setPayableFocused(false);
        setStatusApi(baseUser.statusApi);
        setJoined(toIsoDateInput(baseUser.createdAt));
        setJoinedPickerDate(parseDateOrNow(baseUser.createdAt));
        setDocumentFile(null);
        setDocumentName("");
        setDocumentRemoved(false);
        setClientNotes(clientFromStore?.notes ?? []);
        setNoteTitle("");
        setNoteDescription("");
        setEditingNoteIndex(null);
        setShowNoteModal(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [baseUser._id]);

    const handleAddNote = useCallback(async () => {
        if (!id) return;
        const title = noteTitle.trim();
        const description = noteDescription.trim();

        if (!title || !description) {
            Alert.alert(
                "Missing fields",
                "Please enter note title and description.",
            );
            return;
        }

        const now = new Date().toISOString();
        const nextNotes: ClientNote[] =
            editingNoteIndex === null
                ? [
                      {
                          title,
                          description,
                          createdAt: now,
                          updatedAt: now,
                      },
                      ...(clientNotes || []),
                  ]
                : (clientNotes || []).map((note, idx) =>
                      idx === editingNoteIndex
                          ? {
                                ...note,
                                title,
                                description,
                                updatedAt: now,
                            }
                          : note,
                  );

        setSavingNote(true);
        try {
            const updated = await dispatch(
                updateClient({
                    id: String(id),
                    body: { notes: nextNotes },
                }),
            ).unwrap();

            setClientNotes((updated as Client).notes ?? nextNotes);
            setNoteTitle("");
            setNoteDescription("");
            setEditingNoteIndex(null);
            setShowNoteModal(false);
        } catch (err: any) {
            Alert.alert(
                "Unable to save note",
                err?.message || "Please try again.",
            );
        } finally {
            setSavingNote(false);
        }
    }, [
        id,
        noteTitle,
        noteDescription,
        clientNotes,
        editingNoteIndex,
        dispatch,
    ]);

    const handleEditNote = useCallback((note: ClientNote, index: number) => {
        setEditingNoteIndex(index);
        setNoteTitle(note.title || "");
        setNoteDescription(note.description || "");
        setShowNoteModal(true);
    }, []);

    const handleDeleteNote = useCallback(
        (index: number) => {
            if (!id) return;

            Alert.alert(
                "Delete Note",
                "Are you sure you want to delete this note?",
                [
                    { text: "Cancel", style: "cancel" },
                    {
                        text: "Delete",
                        style: "destructive",
                        onPress: async () => {
                            const nextNotes = (clientNotes || []).filter(
                                (_, idx) => idx !== index,
                            );

                            setSavingNote(true);
                            try {
                                const updated = await dispatch(
                                    updateClient({
                                        id: String(id),
                                        body: { notes: nextNotes },
                                    }),
                                ).unwrap();

                                setClientNotes(
                                    (updated as Client).notes ?? nextNotes,
                                );

                                if (editingNoteIndex === index) {
                                    setEditingNoteIndex(null);
                                    setNoteTitle("");
                                    setNoteDescription("");
                                } else if (
                                    editingNoteIndex !== null &&
                                    editingNoteIndex > index
                                ) {
                                    setEditingNoteIndex(editingNoteIndex - 1);
                                }
                            } catch (err: any) {
                                Alert.alert(
                                    "Unable to delete note",
                                    err?.message || "Please try again.",
                                );
                            } finally {
                                setSavingNote(false);
                            }
                        },
                    },
                ],
            );
        },
        [id, clientNotes, editingNoteIndex, dispatch],
    );

    const handleExportNotes = useCallback(async () => {
        if (!clientNotes.length) {
            Alert.alert("No notes", "Add at least one note before exporting.");
            return;
        }

        setExportingNotes(true);
        try {
            const rows = clientNotes.map((note, idx) => ({
                S_N: idx + 1,
                Title: note.title,
                Description: note.description,
                Created_At: formatDate(note.createdAt),
                Updated_At: formatDate(note.updatedAt),
            }));

            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.json_to_sheet(rows);
            XLSX.utils.book_append_sheet(workbook, worksheet, "Client Notes");

            const fileName = `client-notes-${String(id)}-${Date.now()}.xlsx`;

            if (Platform.OS === "web") {
                XLSX.writeFile(workbook, fileName);
                return;
            }

            const base64 = XLSX.write(workbook, {
                type: "base64",
                bookType: "xlsx",
            });
            const destination = `${FileSystem.cacheDirectory}${fileName}`;

            await FileSystem.writeAsStringAsync(destination, base64, {
                encoding: FileSystem.EncodingType.Base64,
            });

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(destination, {
                    mimeType:
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    UTI: "org.openxmlformats.spreadsheetml.sheet",
                    dialogTitle: "Export Client Notes",
                });
            } else {
                Alert.alert(
                    "Sharing unavailable",
                    "Exported file is ready, but sharing is not supported on this device.",
                );
            }
        } catch (err: any) {
            Alert.alert(
                "Export failed",
                err?.message || "Unable to export notes right now.",
            );
        } finally {
            setExportingNotes(false);
        }
    }, [clientNotes, id]);

    const onSave = async () => {
        if (!id || !dirty) return;

        const toNullableText = (value: string) => {
            const v = value.trim();
            return v.length ? v : null;
        };

        const parsedStaffSize = Number(staffSize);
        const hasStaffSize =
            String(staffSize).trim().length > 0 &&
            Number.isFinite(parsedStaffSize);

        const payableRaw = String(payable ?? "").trim();
        const parsedPayable = payableRaw.length ? parseMoney(payableRaw) : null;

        const body: any = {
            name: toNullableText(name),
            projectName: toNullableText(projectName),
            email: toNullableText(email),
            phoneNumber: toNullableText(phoneNumber),
            dateOfBirth: dateOfBirth ? new Date(dateOfBirth).toISOString() : null,
            source: toNullableText(effectiveSource),
            industry: toNullableText(effectiveIndustry),
            staffSize: hasStaffSize ? parsedStaffSize : null,
            description: toNullableText(description),
            problems: toNullableText(problems),
            strength: toNullableText(strength),
            weakness: toNullableText(weakness),
            opportunities: toNullableText(opportunities),
            threats: toNullableText(threats),
            engagement: toNullableText(engagement),
            deliverables: toNullableText(deliverables),
            payableAmount: parsedPayable,
            status: statusApi,
            createdAt: toIsoDateOrUndefined(joined),
            document: documentRemoved ? null : undefined,
            documentFile: documentRemoved
                ? undefined
                : (documentFile ?? undefined),
        };

        try {
            await dispatch(updateClient({ id: String(id), body })).unwrap();
            // Alert.alert("Saved", "Client info updated successfully.");
            router.back();
        } catch (e: any) {
            Alert.alert("Update failed", e?.message || "Please try again.");
        }
    };

    const saveDisabled = activeTab !== "details" || !dirty || mutationLoading;

    const onDelete = () => {
        if (!id) return;
        Alert.alert(
            "Delete Client",
            "This action cannot be undone. Are you sure you want to delete this client?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await dispatch(deleteClient(String(id))).unwrap();
                            Alert.alert("Deleted", "Client has been removed.");
                            router.back();
                        } catch (e: any) {
                            Alert.alert(
                                "Delete failed",
                                e?.message || "Please try again.",
                            );
                        }
                    },
                },
            ],
        );
    };

    return (
        <SafeAreaView
            edges={
                isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]
            }
            className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
        >
            {/* Header */}
            <PlatformAdaptiveHeader
                title="Client Details"
                backgroundColor="#F5F7FB"
                headerRight={({ tintColor }) =>
                    activeTab === "notes" ? (
                        <Pressable
                            onPress={handleExportNotes}
                            disabled={exportingNotes}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="Share client notes"
                            className="w-10 h-10 rounded-full bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E] items-center justify-center ios:mr-3"
                            style={{ opacity: exportingNotes ? 0.6 : 1 }}
                        >
                            {exportingNotes ? (
                                <ActivityIndicator
                                    size="small"
                                    color={PRIMARY}
                                />
                            ) : (
                                <Share2
                                    size={18}
                                    color={tintColor ?? colors.text}
                                />
                            )}
                        </Pressable>
                    ) : (
                        <HeaderOverflowMenu
                            tintColor={tintColor}
                            wrapperClassName="ios:mr-3"
                            items={[
                                {
                                    key: "installments",
                                    title: "Client Installment",
                                    sfSymbol: "creditcard",
                                    icon: (
                                        <ClipboardCheck
                                            size={18}
                                            color={colors.primaryText}
                                        />
                                    ),
                                    onPress: () =>
                                        router.push({
                                            pathname:
                                                "/(admin)/clients/installments",
                                            params: { clientId: id },
                                        }),
                                },
                                {
                                    key: "share-pdf",
                                    title: isGeneratingPdf
                                        ? "Generating PDF..."
                                        : "Share Client PDF",
                                    sfSymbol: "square.and.arrow.up",
                                    icon: (
                                        <Share2
                                            size={18}
                                            color={colors.text}
                                        />
                                    ),
                                    onPress: () => {
                                        if (!isGeneratingPdf) {
                                            void handleShareClientPdf();
                                        }
                                    },
                                },
                                {
                                    key: "delete",
                                    title: mutationLoading
                                        ? "Deleting..."
                                        : "Delete Client",
                                    sfSymbol: "trash",
                                    destructive: true,
                                    icon: <Trash2 size={18} color="#DC2626" />,
                                    onPress: () => {
                                        if (!mutationLoading) {
                                            onDelete();
                                        }
                                    },
                                },
                            ]}
                        />
                    )
                }
            />
            {detailLoading && !clientFromStore ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color={PRIMARY} />
                    <Text className="mt-2 text-[#6B7280] dark:text-slate-400 font-kumbh">
                        Loading client…
                    </Text>
                </View>
            ) : (
                <>
                    <View className="px-3 mt-1.5 mb-1.5">
                        <View className="rounded-2xl p-1 flex-row bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E]">
                            <Pressable
                                onPress={() => setActiveTab("details")}
                                className={`flex-1 rounded-xl py-2 items-center ${
                                    activeTab === "details" ? "bg-primary" : ""
                                }`}
                            >
                                <Text
                                    className={`font-kumbhBold text-sm ${
                                        activeTab === "details"
                                            ? "text-white"
                                            : "text-[#6B7280] dark:text-slate-400"
                                    }`}
                                >
                                    Details
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={() => setActiveTab("notes")}
                                className={`flex-1 rounded-xl py-2 items-center ${
                                    activeTab === "notes" ? "bg-primary" : ""
                                }`}
                            >
                                <Text
                                    className={`font-kumbhBold text-sm ${
                                        activeTab === "notes"
                                            ? "text-white"
                                            : "text-[#6B7280] dark:text-slate-400"
                                    }`}
                                >
                                    Notes
                                </Text>
                            </Pressable>
                        </View>
                    </View>

                    <KeyboardAvoidingWidget>
                        <ScrollView
                            contentContainerStyle={{
                                paddingBottom:
                                    activeTab === "notes" ? 96 : 24,
                                paddingHorizontal: 12,
                            }}
                            keyboardShouldPersistTaps="handled"
                        >
                            {activeTab === "details" ? (
                                <View className="mt-1">
                                    {/* Summary Strip */}
                                    <View className="rounded-[20px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] p-3 flex-row items-center justify-between">
                                        <View className="flex-row items-center flex-1 mr-2.5">
                                            <View className="h-10 w-10 rounded-xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mr-2.5">
                                                <Text className="font-kumbhBold text-[14px] text-[#4C5FAB] dark:text-[#93A8FF]">
                                                    {(name || "CL")
                                                        .trim()
                                                        .split(/\s+/)
                                                        .slice(0, 2)
                                                        .map((p) =>
                                                            p[0]?.toUpperCase() ??
                                                            "",
                                                        )
                                                        .join("") || "CL"}
                                                </Text>
                                            </View>
                                            <View className="flex-1">
                                                <Text
                                                    className="font-kumbhBold text-[16px] text-[#111827] dark:text-slate-50"
                                                    numberOfLines={1}
                                                >
                                                    {name.trim() ||
                                                        "Unnamed Client"}
                                                </Text>
                                                <Text
                                                    className="font-kumbh text-[12px] text-[#6B7280] dark:text-slate-400"
                                                    numberOfLines={1}
                                                >
                                                    {projectName.trim() ||
                                                        "No project assigned"}
                                                </Text>
                                            </View>
                                        </View>
                                        <View
                                            className={`px-2.5 py-1 rounded-full ${
                                                statusApi === "active"
                                                    ? "bg-emerald-50 dark:bg-emerald-950/60"
                                                    : statusApi === "closed"
                                                      ? "bg-slate-100 dark:bg-[#1D263B]"
                                                      : "bg-amber-50 dark:bg-amber-950/60"
                                            }`}
                                        >
                                            <Text
                                                className={`font-kumbhBold text-[11px] ${
                                                    statusApi === "active"
                                                        ? "text-emerald-700 dark:text-emerald-300"
                                                        : statusApi === "closed"
                                                          ? "text-slate-600 dark:text-slate-300"
                                                          : "text-amber-700 dark:text-amber-300"
                                                }`}
                                            >
                                                {toUiLabel(statusApi)}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Contact & Identity */}
                                    <SectionCard title="Contact & Identity">
                                        <FieldLabel>Name</FieldLabel>
                                        <Input
                                            value={name}
                                            onChangeText={setName}
                                        />

                                        <View className="mt-3">
                                            <FieldLabel>
                                                Project Name
                                            </FieldLabel>
                                            <Input
                                                value={projectName}
                                                onChangeText={setProjectName}
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>Email</FieldLabel>
                                            <Input
                                                value={email}
                                                onChangeText={setEmail}
                                                placeholder="example@domain.com"
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>
                                                Phone Number
                                            </FieldLabel>
                                            <Input
                                                value={phoneNumber}
                                                onChangeText={setPhoneNumber}
                                                placeholder="080..."
                                                keyboardType="numeric"
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>
                                                Date of Birth
                                            </FieldLabel>
                                            <Pressable
                                                onPress={() =>
                                                    setShowBirthdayDatePicker(
                                                        true,
                                                    )
                                                }
                                                className="h-12 flex-row items-center justify-between rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-3.5"
                                            >
                                                <Text
                                                    className={`font-kumbh text-[14px] ${
                                                        dateOfBirth
                                                            ? "text-[#111827] dark:text-slate-50"
                                                            : "text-[#9CA3AF] dark:text-slate-400"
                                                    }`}
                                                >
                                                    {dateOfBirth ||
                                                        "Select date of birth"}
                                                </Text>
                                                <CalendarDays
                                                    size={18}
                                                    color={colors.primaryText}
                                                />
                                            </Pressable>
                                            {dateOfBirth ? (
                                                <Pressable
                                                    onPress={() =>
                                                        setDateOfBirth("")
                                                    }
                                                    className="mt-1.5 self-start"
                                                >
                                                    <Text className="font-kumbhBold text-xs text-[#4C5FAB] dark:text-[#93A8FF]">
                                                        Clear date
                                                    </Text>
                                                </Pressable>
                                            ) : null}
                                        </View>
                                    </SectionCard>

                                    {/* Company & Pipeline */}
                                    <SectionCard title="Company & Pipeline">
                                        <FieldLabel>Source</FieldLabel>
                                        <FieldSelectMenu
                                            title="Select Source"
                                            value={source}
                                            placeholder="Select Source"
                                            options={SOURCE_OPTIONS}
                                            onSelect={(value) => {
                                                setSource(value as SourceType);
                                                if (value !== "Others") {
                                                    setSourceOther("");
                                                }
                                            }}
                                        />
                                        {source === "Others" ? (
                                            <View className="mt-3">
                                                <FieldLabel>
                                                    Other Source
                                                </FieldLabel>
                                                <Input
                                                    value={sourceOther}
                                                    onChangeText={
                                                        setSourceOther
                                                    }
                                                    placeholder="Enter Source"
                                                />
                                            </View>
                                        ) : null}

                                        <View className="mt-3">
                                            <TwoCol>
                                                <View style={{ flex: 1 }}>
                                                    <FieldLabel>
                                                        Industry
                                                    </FieldLabel>
                                                    <FieldSelectMenu
                                                        title="Select Industry"
                                                        value={industry}
                                                        placeholder="Select Industry"
                                                        options={
                                                            INDUSTRY_OPTIONS
                                                        }
                                                        onSelect={(value) => {
                                                            setIndustry(
                                                                String(value),
                                                            );
                                                            if (
                                                                value !==
                                                                "Other"
                                                            ) {
                                                                setIndustryOther(
                                                                    "",
                                                                );
                                                            }
                                                        }}
                                                    />
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <FieldLabel>
                                                        Staff Size
                                                    </FieldLabel>
                                                    <FieldSelectMenu
                                                        title="Select Staff Size"
                                                        value={
                                                            staffSize
                                                                ? Number(
                                                                      staffSize,
                                                                  )
                                                                : undefined
                                                        }
                                                        displayValue={
                                                            staffSize
                                                                ? (STAFF_SIZE_OPTIONS.find(
                                                                      (opt) =>
                                                                          opt.value ===
                                                                          Number(
                                                                              staffSize,
                                                                          ),
                                                                  )?.label ??
                                                                  staffSize)
                                                                : ""
                                                        }
                                                        placeholder="Select Staff Size"
                                                        options={
                                                            STAFF_SIZE_OPTIONS
                                                        }
                                                        onSelect={(value) =>
                                                            setstaffSize(
                                                                String(value),
                                                            )
                                                        }
                                                    />
                                                </View>
                                            </TwoCol>
                                        </View>
                                        {industry === "Other" ? (
                                            <View className="mt-3">
                                                <FieldLabel>
                                                    Other Industry
                                                </FieldLabel>
                                                <Input
                                                    value={industryOther}
                                                    onChangeText={
                                                        setIndustryOther
                                                    }
                                                    placeholder="Enter industry"
                                                />
                                            </View>
                                        ) : null}

                                        <View className="mt-3">
                                            <TwoCol>
                                                <View style={{ flex: 1 }}>
                                                    <FieldLabel>
                                                        Payable Amount
                                                    </FieldLabel>
                                                    <Input
                                                        value={
                                                            payableFocused
                                                                ? parseMoney(
                                                                      payable,
                                                                  )
                                                                : formatGroupedMoneyInput(
                                                                      payable,
                                                                  )
                                                        }
                                                        onChangeText={(t) =>
                                                            setPayable(
                                                                sanitizeMoneyInput(
                                                                    t,
                                                                ),
                                                            )
                                                        }
                                                        onFocus={() =>
                                                            setPayableFocused(
                                                                true,
                                                            )
                                                        }
                                                        onBlur={() => {
                                                            setPayable(
                                                                moneyToInput(
                                                                    parseMoney(
                                                                        payable,
                                                                    ),
                                                                ),
                                                            );
                                                            setPayableFocused(
                                                                false,
                                                            );
                                                        }}
                                                        keyboardType={
                                                            Platform.OS ===
                                                            "ios"
                                                                ? "decimal-pad"
                                                                : "numeric"
                                                        }
                                                    />
                                                </View>

                                                <View style={{ flex: 1 }}>
                                                    <FieldLabel>
                                                        Status
                                                    </FieldLabel>
                                                    <FieldSelectMenu
                                                        title="Select Status"
                                                        value={statusApi}
                                                        displayValue={toUiLabel(
                                                            statusApi,
                                                        )}
                                                        placeholder="Select Status"
                                                        options={STATUS_OPTIONS}
                                                        onSelect={(value) =>
                                                            setStatusApi(
                                                                value as ApiStatus,
                                                            )
                                                        }
                                                    />
                                                </View>
                                            </TwoCol>
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>Joined</FieldLabel>
                                            <Pressable
                                                onPress={() => {
                                                    setJoinedPickerDate(
                                                        parseDateOrNow(joined),
                                                    );
                                                    setShowJoinedDatePicker(
                                                        true,
                                                    );
                                                }}
                                                className="h-12 flex-row items-center justify-between rounded-2xl border border-gray-200 dark:border-[#27344E] bg-[#F9FAFB] dark:bg-[#1D263B] px-3.5"
                                            >
                                                <Text className="font-kumbh text-[14px] text-[#111827] dark:text-slate-50">
                                                    {formatDate(
                                                        toIsoDateOrUndefined(
                                                            joined,
                                                        ),
                                                    )}
                                                </Text>
                                                <CalendarDays
                                                    size={18}
                                                    color={colors.primaryText}
                                                />
                                            </Pressable>
                                        </View>
                                    </SectionCard>

                                    {/* Strategy & Scope */}
                                    <SectionCard title="Strategy & Scope">
                                        <FieldLabel>Description</FieldLabel>
                                        <Input
                                            value={description}
                                            onChangeText={setDescription}
                                            multiline
                                        />

                                        <View className="mt-3">
                                            <FieldLabel>
                                                Problems Faced
                                            </FieldLabel>
                                            <Input
                                                value={problems}
                                                onChangeText={setProblems}
                                                multiline
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>Strengths</FieldLabel>
                                            <Input
                                                value={strength}
                                                onChangeText={setStrength}
                                                multiline
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>Weakness</FieldLabel>
                                            <Input
                                                value={weakness}
                                                onChangeText={setWeakness}
                                                multiline
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>
                                                Opportunities
                                            </FieldLabel>
                                            <Input
                                                value={opportunities}
                                                onChangeText={setOpportunities}
                                                multiline
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>Threats</FieldLabel>
                                            <Input
                                                value={threats}
                                                onChangeText={setThreats}
                                                multiline
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>
                                                Engagement Offered
                                            </FieldLabel>
                                            <Input
                                                value={engagement}
                                                onChangeText={setEngagement}
                                            />
                                        </View>

                                        <View className="mt-3">
                                            <FieldLabel>
                                                Deliverables
                                            </FieldLabel>
                                            <Input
                                                value={deliverables}
                                                onChangeText={setDeliverables}
                                            />
                                        </View>
                                    </SectionCard>

                                    {/* Client Document */}
                                    <SectionCard title="Client Document (PDF)">
                                        <View className="flex-row items-center gap-2.5 rounded-2xl bg-[#F9FAFB] dark:bg-[#1D263B] border border-gray-200/80 dark:border-[#27344E] px-3 py-2.5">
                                            <View className="h-8 w-8 rounded-xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
                                                <FileText
                                                    size={16}
                                                    color={colors.primaryText}
                                                />
                                            </View>
                                            <Text
                                                className="flex-1 font-kumbh text-[13px] text-[#111827] dark:text-slate-50"
                                                numberOfLines={1}
                                            >
                                                {documentLabel}
                                            </Text>
                                        </View>

                                        <View
                                            className="mt-2.5 flex-row"
                                            style={{ gap: 8 }}
                                        >
                                            <Pressable
                                                onPress={handleSaveDocument}
                                                disabled={
                                                    !documentLink &&
                                                    !documentFile
                                                }
                                                className="flex-1 rounded-2xl px-3 py-2.5 items-center"
                                                style={{
                                                    backgroundColor: PRIMARY,
                                                    opacity:
                                                        !documentLink &&
                                                        !documentFile
                                                            ? 0.5
                                                            : 1,
                                                }}
                                            >
                                                <Text className="font-kumbhBold text-[13px] text-white">
                                                    Save PDF
                                                </Text>
                                            </Pressable>
                                            <Pressable
                                                onPress={handleAttachDocument}
                                                disabled={uploadingDocument}
                                                className="flex-1 rounded-2xl px-3 py-2.5 items-center border"
                                                style={{
                                                    borderColor: PRIMARY,
                                                    backgroundColor:
                                                        "transparent",
                                                    opacity: uploadingDocument
                                                        ? 0.6
                                                        : 1,
                                                }}
                                            >
                                                <Text
                                                    className="font-kumbhBold text-[13px]"
                                                    style={{
                                                        color: colors.primaryText,
                                                    }}
                                                >
                                                    {documentFile
                                                        ? "Replace"
                                                        : "Upload"}
                                                </Text>
                                            </Pressable>
                                        </View>
                                        <Pressable
                                            onPress={handleDeleteDocument}
                                            disabled={
                                                !documentLink && !documentFile
                                            }
                                            className="mt-2 rounded-2xl px-3 py-2.5 items-center border"
                                            style={{
                                                borderColor: "#DC2626",
                                                backgroundColor: "transparent",
                                                opacity:
                                                    !documentLink &&
                                                    !documentFile
                                                        ? 0.5
                                                        : 1,
                                            }}
                                        >
                                            <Text
                                                className="font-kumbhBold text-[13px]"
                                                style={{ color: "#DC2626" }}
                                            >
                                                Delete Document
                                            </Text>
                                        </Pressable>
                                    </SectionCard>

                                    {/* Bottom Save Button */}
                                    <Pressable
                                        disabled={saveDisabled}
                                        onPress={onSave}
                                        className={`mt-4 h-12 rounded-2xl items-center justify-center ${
                                            saveDisabled
                                                ? "bg-gray-200 dark:bg-[#1D263B]"
                                                : "bg-primary"
                                        }`}
                                        style={{
                                            opacity: mutationLoading ? 0.75 : 1,
                                        }}
                                    >
                                        {mutationLoading ? (
                                            <View className="flex-row items-center gap-2">
                                                <ActivityIndicator
                                                    size="small"
                                                    color="#FFFFFF"
                                                />
                                                <Text className="font-kumbhBold text-[14px] text-white">
                                                    Saving Changes...
                                                </Text>
                                            </View>
                                        ) : (
                                            <Text
                                                className={`font-kumbhBold text-[14px] ${
                                                    saveDisabled
                                                        ? "text-[#9CA3AF] dark:text-slate-500"
                                                        : "text-white"
                                                }`}
                                            >
                                                Save Changes
                                            </Text>
                                        )}
                                    </Pressable>
                                </View>
                            ) : (
                                <View className="mt-2">
                                    <View>
                                        <View className="flex-row items-center justify-between mb-2">
                                            <Text className="font-kumbhBold text-[#0F172A] dark:text-slate-50 text-base">
                                                Saved Notes
                                            </Text>

                                            <Text className="font-kumbh text-xs text-[#64748B] dark:text-slate-400">
                                                {clientNotes.length} total
                                            </Text>
                                        </View>

                                        <View style={{ gap: 8 }}>
                                            {clientNotes.length === 0 ? (
                                                <View className="rounded-[20px] p-5 border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] items-center">
                                                    <Text className="font-kumbhBold text-[#111827] dark:text-slate-50 text-base">
                                                        No Notes Yet
                                                    </Text>
                                                    <Text className="font-kumbh text-sm text-[#6B7280] dark:text-slate-400 mt-1 text-center">
                                                        No notes added yet for
                                                        this client.
                                                    </Text>
                                                </View>
                                            ) : (
                                                clientNotes.map(
                                                    (note, index) => (
                                                        <View
                                                            key={`${note.createdAt || "note"}-${index}`}
                                                            className="rounded-[20px] p-3.5 border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30]"
                                                        >
                                                            <View className="flex-row items-center justify-between">
                                                                <Text className="font-kumbhBold text-[#111827] dark:text-slate-50 text-base flex-1 pr-3">
                                                                    {note.title}
                                                                </Text>
                                                                <View
                                                                    className="flex-row items-center"
                                                                    style={{
                                                                        gap: 8,
                                                                    }}
                                                                >
                                                                    <Pressable
                                                                        onPress={() =>
                                                                            handleEditNote(
                                                                                note,
                                                                                index,
                                                                            )
                                                                        }
                                                                        className="w-9 h-9 rounded-full items-center justify-center"
                                                                        style={{
                                                                            backgroundColor:
                                                                                isDark
                                                                                    ? "#1E2949"
                                                                                    : "#EEF2FF",
                                                                        }}
                                                                    >
                                                                        <Pencil
                                                                            size={
                                                                                16
                                                                            }
                                                                            color={
                                                                                isDark
                                                                                    ? "#93A8FF"
                                                                                    : "#4338CA"
                                                                            }
                                                                        />
                                                                    </Pressable>
                                                                    <Pressable
                                                                        onPress={() =>
                                                                            handleDeleteNote(
                                                                                index,
                                                                            )
                                                                        }
                                                                        className="w-9 h-9 rounded-full items-center justify-center"
                                                                        style={{
                                                                            backgroundColor:
                                                                                isDark
                                                                                    ? "#450A0A"
                                                                                    : "#FEE2E2",
                                                                        }}
                                                                    >
                                                                        <Trash2
                                                                            size={
                                                                                16
                                                                            }
                                                                            color="#B91C1C"
                                                                        />
                                                                    </Pressable>
                                                                </View>
                                                            </View>
                                                            <Text className="mt-2 font-kumbh text-gray-700 dark:text-slate-200">
                                                                {
                                                                    note.description
                                                                }
                                                            </Text>
                                                            <Text className="mt-3 font-kumbh text-xs text-gray-500 dark:text-slate-400">
                                                                {formatDate(
                                                                    note.createdAt,
                                                                )}
                                                            </Text>
                                                        </View>
                                                    ),
                                                )
                                            )}
                                        </View>
                                    </View>
                                </View>
                            )}
                        </ScrollView>
                    </KeyboardAvoidingWidget>

                    {activeTab === "notes" ? (
                        <Pressable
                            onPress={() => {
                                setEditingNoteIndex(null);
                                setNoteTitle("");
                                setNoteDescription("");
                                setShowNoteModal(true);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel="Add note"
                            className="absolute right-5 h-14 w-14 rounded-full bg-primary items-center justify-center shadow-lg"
                            style={{
                                bottom: Math.max(insets.bottom, 16) + 8,
                            }}
                        >
                            <Plus size={24} color="#FFFFFF" />
                        </Pressable>
                    ) : null}

                    <DatePickerModal
                        visible={showJoinedDatePicker}
                        value={joinedPickerDate}
                        onCancel={() => setShowJoinedDatePicker(false)}
                        onDone={() => setShowJoinedDatePicker(false)}
                        onDateChange={(d) => {
                            setJoinedPickerDate(d);
                            setJoined(toIsoDateInput(d.toISOString()));
                        }}
                    />

                    <DatePickerModal
                        visible={showBirthdayDatePicker}
                        value={birthdayPickerDate(dateOfBirth)}
                        maximumDate={new Date()}
                        onCancel={() => setShowBirthdayDatePicker(false)}
                        onDone={() => setShowBirthdayDatePicker(false)}
                        onDateChange={(date) =>
                            setDateOfBirth(birthdayInputFromDate(date))
                        }
                    />

                    <Modal
                        visible={showNoteModal}
                        transparent
                        animationType="slide"
                        onRequestClose={closeNoteModal}
                    >
                        <KeyboardAvoidingView
                            behavior={
                                Platform.OS === "ios" ? "padding" : undefined
                            }
                            className="flex-1 justify-end"
                        >
                            <Pressable
                                className="absolute inset-0 bg-black/40"
                                onPress={closeNoteModal}
                            />
                            <View className="bg-[#F5F7FB] dark:bg-[#1D263B] rounded-t-[28px] px-4 pt-3 pb-6">
                                <View className="items-center mb-3">
                                    <View className="w-10 h-1 rounded-full bg-gray-300 dark:bg-[#334155]" />
                                </View>

                                <Text className="font-kumbhBold text-[#111827] dark:text-slate-50 text-lg">
                                    {editingNoteIndex === null
                                        ? "Add Note"
                                        : "Edit Note"}
                                </Text>
                                <Text className="font-kumbh text-xs text-[#64748B] dark:text-slate-400 mt-0.5 mb-3">
                                    Capture important context for this client.
                                </Text>

                                <FieldLabel>Title</FieldLabel>
                                <Input
                                    value={noteTitle}
                                    onChangeText={setNoteTitle}
                                    placeholder="Enter note title"
                                />

                                <View className="mt-3">
                                    <FieldLabel>Description</FieldLabel>
                                    <Input
                                        value={noteDescription}
                                        onChangeText={setNoteDescription}
                                        placeholder="Enter note details"
                                        multiline
                                    />
                                </View>

                                <View
                                    className="flex-row mt-4"
                                    style={{ gap: 10 }}
                                >
                                    <Pressable
                                        onPress={closeNoteModal}
                                        disabled={savingNote}
                                        className="flex-1 rounded-2xl py-3.5 items-center border"
                                        style={{
                                            borderColor: colors.border,
                                            backgroundColor: colors.card,
                                            opacity: savingNote ? 0.6 : 1,
                                        }}
                                    >
                                        <Text className="font-kumbhBold text-[#334155] dark:text-slate-200">
                                            Cancel
                                        </Text>
                                    </Pressable>
                                    <Pressable
                                        onPress={handleAddNote}
                                        disabled={savingNote}
                                        className="flex-1 rounded-2xl py-3.5 items-center"
                                        style={{
                                            backgroundColor: PRIMARY,
                                            opacity: savingNote ? 0.7 : 1,
                                        }}
                                    >
                                        <Text className="font-kumbhBold text-white">
                                            {savingNote
                                                ? "Saving..."
                                                : editingNoteIndex === null
                                                  ? "Add Note"
                                                  : "Save Changes"}
                                        </Text>
                                    </Pressable>
                                </View>
                            </View>
                        </KeyboardAvoidingView>
                    </Modal>
                </>
            )}
        </SafeAreaView>
    );
}

function KeyboardAvoidingWidget({ children }: { children: React.ReactNode }) {
    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.select({ ios: "padding", android: undefined })}
            keyboardVerticalOffset={
                Platform.select({ ios: 70, android: 0 }) ?? 0
            }
        >
            {children}
        </KeyboardAvoidingView>
    );
}
