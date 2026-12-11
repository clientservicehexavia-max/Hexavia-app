// app/(app)/tasks/StatusScreen.tsx
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  ClipboardList,
  FolderKanban,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as XLSX from "xlsx";

import { api } from "@/api/axios";
import BoardCard from "@/components/client/tasks/BoardCard";
import OptionSheet from "@/components/common/OptionSheet";
import FabCreate from "@/components/staff/tasks/FabCreate";
import CreateTaskModal from "@/components/staff/tasks/modals/CreateTaskModal";
import TaskDetailModal from "@/components/staff/tasks/modals/TaskDetailModal";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

import { showError } from "@/components/ui/toast";
import { useAppTheme } from "@/hooks/useAppTheme";
import {
  ChannelStatusKey,
  ChannelTask,
  makeSelectChannelTasksByChannelId,
  makeSelectChannelTasksByStatus,
  makeSelectDefaultChannelId,
  selectChannelById,
  selectStatus as selectChannelsStatus,
} from "@/redux/channels/channels.selectors";
import {
  deleteChannelTask,
  fetchChannelById,
  fetchChannelTasks,
} from "@/redux/channels/channels.thunks";
import { selectUser } from "@/redux/user/user.slice";
import { fetchProfile } from "@/redux/user/user.thunks";

import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import { CustomTextInput } from "@/components/ui/CustomInput";
import { SwipeableTabView } from "@/components/ui/SwipeableTabView";
import { STATUS_META } from "@/features/staff/types";
import { formatDateLabel, getDateKey } from "@/utils/format";

const PRIMARY = "#4C5FAB";

// Tabs you want to show
const TABS: { key: ChannelStatusKey; label: string }[] = [
  { key: "not-started", label: "Not started" },
  { key: "in-progress", label: "In progress" },
  { key: "completed", label: "Completed" },
  { key: "canceled", label: "Canceled" },
];

const SPREADSHEET_MIME_TYPES = [
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

type PickedSpreadsheet = {
  uri: string;
  name?: string | null;
  mimeType?: string | null;
  file?: { arrayBuffer: () => Promise<ArrayBuffer> };
};

type ImportedTaskDraft = {
  name: string;
  description: string;
  alreadyExists: boolean;
  status: ChannelStatusKey;
};

type SheetTaskDraft = {
  description: string;
  status: ChannelStatusKey;
};

const STATUS_OPTIONS = TABS.map((tab) => ({
  label: tab.label,
  value: tab.key,
}));

type SheetOption = {
  label: string;
  value: string;
};

const generateTaskTitle = (description: string, index: number) => {
  const normalized = description
    .replace(/\s+/g, " ")
    .replace(/^([-*]|\d+[.)])\s*/, "")
    .trim();
  const firstClause = normalized.split(/[.;:]/)[0]?.trim() || normalized;
  const words = firstClause.split(" ").filter(Boolean);
  const title = words.slice(0, 8).join(" ").trim();

  if (!title) return `Task ${index + 1}`;
  return words.length > 8 ? `${title}...` : title;
};

const taskIdentityKey = (title?: string | null, description?: string | null) =>
  `${String(title ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()}::${String(description ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()}`;

const getTaskId = (task: ChannelTask) =>
  String((task as any)?.id ?? (task as any)?._id ?? "");

const getTaskAssigneeNames = (
  task: ChannelTask,
  memberLookup: Map<string, string>,
): string[] => {
  const entries = task.assignees ?? (task.assignee ? [task.assignee] : []);
  return entries
    .map(
      (assignee) =>
        assignee.name ??
        assignee.email ??
        (assignee.id ? memberLookup.get(assignee.id) : null) ??
        assignee.id ??
        null,
    )
    .filter(Boolean) as string[];
};

const indexedExcelColors: Record<number, string> = {
  3: "FF0000",
  4: "00FF00",
  6: "FFFF00",
  10: "FF0000",
  11: "00FF00",
  13: "FFFF00",
  17: "00FF00",
  50: "00FF00",
};

const normalizeRgb = (value?: string | number | null) => {
  if (value === undefined || value === null) return null;
  const raw = String(value).replace(/[^a-fA-F0-9]/g, "");
  if (raw.length < 6) return null;
  return raw.slice(-6).toUpperCase();
};

const statusFromRgb = (rgb?: string | null): ChannelStatusKey => {
  const normalized = normalizeRgb(rgb);
  if (!normalized) return "not-started";

  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);

  if (r >= 130 && r - g >= 25 && r - b >= 25) return "not-started";
  if (r >= 130 && g >= 120 && r - b >= 35 && g - b >= 35) {
    return "in-progress";
  }
  if (g >= 110 && g - r >= 20 && g - b >= 20) return "completed";

  return "not-started";
};

const getCellFillDebug = (cell: any) => {
  const style = cell?.s;
  const fill = style?.fill ?? style;
  const fgColor = fill?.fgColor ?? fill?.foregroundColor;
  const bgColor = fill?.bgColor ?? fill?.backgroundColor;
  const color = fgColor ?? bgColor;

  return {
    fill,
    fgColor,
    bgColor,
    selectedColor: color,
    normalizedRgb:
      normalizeRgb(color?.rgb) ??
      (typeof color?.indexed === "number"
        ? (indexedExcelColors[color.indexed] ?? null)
        : null),
  };
};

const readSpreadsheetWorkbook = async (file: PickedSpreadsheet) => {
  const name = file.name ?? "spreadsheet";
  const lowerName = name.toLowerCase();

  if (Platform.OS === "web" && file.file) {
    const buffer = await file.file.arrayBuffer();
    return XLSX.read(buffer, {
      type: "array",
      raw: false,
      cellStyles: true,
    });
  }

  if (lowerName.endsWith(".csv") || file.mimeType === "text/csv") {
    const csv = await FileSystem.readAsStringAsync(file.uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    return XLSX.read(csv, {
      type: "string",
      raw: false,
      cellStyles: true,
    });
  }

  const base64 = await FileSystem.readAsStringAsync(file.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return XLSX.read(base64, {
    type: "base64",
    raw: false,
    cellStyles: true,
  });
};

const getSheetTaskDrafts = (
  workbook: XLSX.WorkBook,
  sheetName: string,
): SheetTaskDraft[] => {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const range = sheet["!ref"] ? XLSX.utils.decode_range(sheet["!ref"]) : null;
  if (!range) return [];

  const drafts: SheetTaskDraft[] = [];
  for (let row = range.s.r; row <= range.e.r; row += 1) {
    const cell = sheet[XLSX.utils.encode_cell({ r: row, c: 0 })];
    const description = String(cell?.w ?? cell?.v ?? "").trim();
    if (!description) continue;
    const fillDebug = getCellFillDebug(cell);
    const status = statusFromRgb(fillDebug.normalizedRgb);

    console.log("[task-import] detected cell color", {
      sheetName,
      cell: XLSX.utils.encode_cell({ r: row, c: 0 }),
      value: description,
      ...fillDebug,
      mappedStatus: status,
    });

    drafts.push({
      description,
      status,
    });
  }

  return drafts;
};

const buildSheetOptions = (workbook: XLSX.WorkBook): SheetOption[] =>
  workbook.SheetNames.map((sheetName) => {
    const count = getSheetTaskDrafts(workbook, sheetName).length;
    const suffix = count === 1 ? "task" : "tasks";
    return {
      label: `${sheetName} (${count} ${suffix})`,
      value: sheetName,
    };
  });

export default function StatusScreen() {
  const { isDark, colors } = useAppTheme();
  type TaskListItem =
    | { type: "date"; key: string; ts: number }
    | { type: "task"; key: string; task: ChannelTask };
  const params = useLocalSearchParams<{
    status?: ChannelStatusKey;
    channelId?: string;
  }>();
  const statusKey: ChannelStatusKey =
    (params.status as ChannelStatusKey) || "in-progress";
  const paramChannelId = (params.channelId as string) || null;
  const isIOS = Platform.OS === "ios";
  const routes = useMemo(
    () =>
      TABS.map((tab) => ({
        key: tab.key,
        title: tab.label,
      })),
    [],
  );
  const initialTabIndex = Math.max(
    0,
    TABS.findIndex((tab) => tab.key === statusKey),
  );
  const [tabIndex, setTabIndex] = useState(initialTabIndex);

  const dispatch = useAppDispatch();

  // ensure we have user (for default channel calculation)
  const user = useAppSelector(selectUser);
  useEffect(() => {
    if (!user?._id) dispatch(fetchProfile());
  }, [dispatch, user?._id]);

  const defaultChannelId = useAppSelector(
    makeSelectDefaultChannelId(user?._id ?? null, "recent"),
  );
  const channelId = paramChannelId || defaultChannelId || null;

  // fetch the chosen channel when id becomes known
  useEffect(() => {
    if (!channelId) return;
    dispatch(fetchChannelById(String(channelId)));
    dispatch(fetchChannelTasks(String(channelId)));
  }, [dispatch, channelId]);

  const channelsStatus = useAppSelector(selectChannelsStatus);

  // derive tasks
  const selectAllChannelTasks = useMemo(
    () => makeSelectChannelTasksByChannelId(channelId),
    [channelId],
  );
  const selectChannelTasksByStatus = useMemo(
    () => makeSelectChannelTasksByStatus(channelId, statusKey),
    [channelId, statusKey],
  );

  const allChannelTasks = useAppSelector(selectAllChannelTasks);
  const list = useAppSelector(selectChannelTasksByStatus);
  const channel = useAppSelector(selectChannelById(channelId ?? ""));

  const memberLookup = useMemo(() => {
    const map = new Map<string, string>();
    const rawMembers = Array.isArray((channel as any)?.members)
      ? (channel as any).members
      : [];
    rawMembers.forEach((m: any, idx: number) => {
      const base = typeof m === "string" ? { _id: m } : (m ?? {});
      const entry = base?.user ?? base?.member ?? base ?? {};
      const profile =
        entry?._id && typeof entry._id === "object" ? entry._id : entry;
      const rawId =
        profile?._id ??
        profile?.id ??
        entry?._id ??
        entry?.id ??
        base?.userId ??
        base?.memberId ??
        base?._id ??
        base?.id ??
        (typeof m === "string" ? m : null) ??
        `member-${idx}`;
      const name =
        profile?.fullname ??
        profile?.name ??
        profile?.username ??
        profile?.email ??
        entry?.name ??
        entry?.username ??
        base?.name ??
        base?.email ??
        null;
      const id = rawId ? String(rawId) : "";
      if (id && name && !map.has(id)) map.set(id, String(name));
    });
    return map;
  }, [channel]);

  // modals
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [pickedFileName, setPickedFileName] = useState<string | null>(null);
  const [pendingWorkbook, setPendingWorkbook] = useState<XLSX.WorkBook | null>(
    null,
  );
  const [pendingFileName, setPendingFileName] = useState<string | null>(null);
  const [sheetOptions, setSheetOptions] = useState<SheetOption[]>([]);
  const [showSheetPicker, setShowSheetPicker] = useState(false);
  const [importedTasks, setImportedTasks] = useState<ImportedTaskDraft[]>([]);
  const [statusPickerIndex, setStatusPickerIndex] = useState<number | null>(
    null,
  );
  const [pickingFile, setPickingFile] = useState(false);
  const [importingTasks, setImportingTasks] = useState(false);
  const [importProgress, setImportProgress] = useState({
    completed: 0,
    total: 0,
  });
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [edit, setEdit] = useState(null);

  const selectionMode = selectedTaskIds.length > 0;
  const visibleTaskIds = useMemo(
    () => list.map((task) => getTaskId(task)).filter(Boolean),
    [list],
  );
  const allVisibleSelected = useMemo(() => {
    if (!visibleTaskIds.length) return false;
    return visibleTaskIds.every((taskId) => selectedTaskIds.includes(taskId));
  }, [selectedTaskIds, visibleTaskIds]);

  const isLoading = channelsStatus === "loading" && !allChannelTasks.length;

  const filteredTasksByStatus = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const grouped: Record<ChannelStatusKey, ChannelTask[]> = {
      "not-started": [],
      "in-progress": [],
      completed: [],
      canceled: [],
    };

    for (const task of allChannelTasks) {
      const bucket = grouped[task.status];
      if (!bucket) continue;

      if (q) {
        const assigneeText = getTaskAssigneeNames(task, memberLookup)
          .join(" ")
          .toLowerCase();
        const hay =
          `${task.title ?? ""} ${task.description ?? ""} ${assigneeText}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      bucket.push(task);
    }

    return grouped;
  }, [allChannelTasks, memberLookup, searchQuery]);

  const listDataByStatus = useMemo(() => {
    const outByStatus = {} as Record<ChannelStatusKey, TaskListItem[]>;

    for (const tab of TABS) {
      const out: TaskListItem[] = [];
      let lastDateKey: string | null = null;
      for (const task of filteredTasksByStatus[tab.key]) {
        const ts = typeof task.createdAt === "number" ? task.createdAt : NaN;
        if (Number.isFinite(ts)) {
          const dateKey = getDateKey(ts);
          if (dateKey !== lastDateKey) {
            out.push({ type: "date", key: `d-${dateKey}`, ts });
            lastDateKey = dateKey;
          }
        }
        out.push({ type: "task", key: `t-${task.id}`, task });
      }
      outByStatus[tab.key] = out;
    }

    return outByStatus;
  }, [filteredTasksByStatus]);

  const statusCounts = useMemo(() => {
    const counts: Record<ChannelStatusKey, number> = {
      "not-started": 0,
      "in-progress": 0,
      completed: 0,
      canceled: 0,
    };
    for (const task of allChannelTasks) {
      if (counts[task.status] !== undefined) {
        counts[task.status] += 1;
      }
    }
    return counts;
  }, [allChannelTasks]);

  const totalTasksCount = allChannelTasks.length;
  const completedCount = statusCounts.completed;
  const completionPct =
    totalTasksCount > 0
      ? Math.round((completedCount / totalTasksCount) * 100)
      : 0;

  useEffect(() => {
    setTabIndex(initialTabIndex);
  }, [initialTabIndex]);

  useEffect(() => {
    setSelectedTaskIds([]);
  }, [channelId, statusKey]);

  useEffect(() => {
    const validIds = new Set(allChannelTasks.map((task) => getTaskId(task)));
    setSelectedTaskIds((current) =>
      current.filter((taskId) => validIds.has(taskId)),
    );
  }, [allChannelTasks]);

  const goTab = (key: ChannelStatusKey) => {
    router.setParams({ status: key, channelId: channelId ?? undefined });
  };

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    if (!channelId) return;
    try {
      setRefreshing(true);
      await dispatch(fetchChannelById(String(channelId))).unwrap();
      await dispatch(fetchChannelTasks(String(channelId))).unwrap();
    } catch {
    } finally {
      setRefreshing(false);
    }
  }, [dispatch, channelId]);

  const clearSelection = useCallback(() => {
    setSelectedTaskIds([]);
  }, []);

  const toggleTaskSelection = useCallback((taskId: string) => {
    setSelectedTaskIds((current) =>
      current.includes(taskId)
        ? current.filter((id) => id !== taskId)
        : [...current, taskId],
    );
  }, []);

  const selectAllVisibleTasks = useCallback(() => {
    if (!visibleTaskIds.length) return;
    setSelectedTaskIds((current) => {
      const merged = new Set(current);
      visibleTaskIds.forEach((taskId) => merged.add(taskId));
      return Array.from(merged);
    });
  }, [visibleTaskIds]);

  const handleBulkDelete = useCallback(async () => {
    if (!channelId || !selectedTaskIds.length || bulkDeleting) return;

    try {
      setBulkDeleting(true);
      const results = await Promise.allSettled(
        selectedTaskIds.map((taskId) =>
          dispatch(
            deleteChannelTask({
              channelId: String(channelId),
              taskId,
            }),
          ).unwrap(),
        ),
      );
      const failed = results.filter(
        (result) => result.status === "rejected",
      ).length;

      await dispatch(fetchChannelTasks(String(channelId))).unwrap();
      setSelectedTaskIds([]);

      if (failed > 0) {
        showError(
          `${failed} task${failed === 1 ? "" : "s"} could not be deleted.`,
        );
      }
    } finally {
      setBulkDeleting(false);
    }
  }, [bulkDeleting, channelId, dispatch, selectedTaskIds]);

  const confirmBulkDelete = useCallback(() => {
    if (!selectedTaskIds.length || bulkDeleting) return;
    const count = selectedTaskIds.length;

    Alert.alert(
      `Delete ${count} task${count === 1 ? "" : "s"}?`,
      "This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            handleBulkDelete();
          },
        },
      ],
    );
  }, [bulkDeleting, handleBulkDelete, selectedTaskIds.length]);

  const handleTaskDeleted = useCallback(
    async (taskId: string) => {
      setSelectedTaskIds((current) =>
        current.filter((item) => item !== taskId),
      );
      if (channelId) {
        await dispatch(fetchChannelTasks(String(channelId))).unwrap();
      }
      setEdit(null);
    },
    [channelId, dispatch],
  );

  const resetImport = useCallback(() => {
    setPickedFileName(null);
    setPendingWorkbook(null);
    setPendingFileName(null);
    setSheetOptions([]);
    setShowSheetPicker(false);
    setImportedTasks([]);
    setStatusPickerIndex(null);
    setImportProgress({ completed: 0, total: 0 });
  }, []);

  const closeImport = useCallback(() => {
    if (pickingFile || importingTasks) return;
    setShowImport(false);
    resetImport();
  }, [importingTasks, pickingFile, resetImport]);

  const finishImport = useCallback(() => {
    setShowImport(false);
    resetImport();
  }, [resetImport]);

  const openImportPreview = useCallback(
    (fileName: string, sheetName: string, drafts: SheetTaskDraft[]) => {
      const seenTaskKeys = new Set(
        allChannelTasks.map((task) =>
          taskIdentityKey(task.title, task.description),
        ),
      );

      setPickedFileName(`${fileName} • ${sheetName}`);
      setImportedTasks(
        drafts.map((draft, index) => {
          const { description } = draft;
          const name = generateTaskTitle(description, index);
          const key = taskIdentityKey(name, description);
          const alreadyExists = seenTaskKeys.has(key);
          seenTaskKeys.add(key);

          return {
            name,
            description,
            alreadyExists,
            status: draft.status,
          };
        }),
      );
      setShowImport(true);
    },
    [allChannelTasks],
  );

  const closeSheetPicker = useCallback(() => {
    setShowSheetPicker(false);
  }, []);

  const pickTaskSheet = useCallback(async () => {
    try {
      setPickingFile(true);
      const result = await DocumentPicker.getDocumentAsync({
        type: SPREADSHEET_MIME_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        showError("Could not read the selected file.");
        return;
      }

      const fileName = asset.name ?? "Selected spreadsheet";
      const workbook = await readSpreadsheetWorkbook({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        file: (asset as any).file,
      });

      if (!workbook.SheetNames.length) {
        showError("No sheets found in this file.");
        return;
      }

      if (workbook.SheetNames.length > 1) {
        setPendingWorkbook(workbook);
        setPendingFileName(fileName);
        setSheetOptions(buildSheetOptions(workbook));
        setShowSheetPicker(true);
        return;
      }

      const sheetName = workbook.SheetNames[0];
      const drafts = sheetName ? getSheetTaskDrafts(workbook, sheetName) : [];

      if (!drafts.length) {
        showError("No tasks found in column A.");
        return;
      }

      openImportPreview(fileName, sheetName ?? "Sheet 1", drafts);
    } catch (err: any) {
      showError(
        "Could not import spreadsheet.",
        err?.message ?? "Please choose a valid CSV, XLS, or XLSX file.",
      );
    } finally {
      setPickingFile(false);
    }
  }, [openImportPreview]);

  const handleSheetSelect = useCallback(
    (value: string | number) => {
      if (!pendingWorkbook || !pendingFileName) return;

      const sheetName = String(value);
      const drafts = getSheetTaskDrafts(pendingWorkbook, sheetName);

      if (!drafts.length) {
        showError(`No tasks found in column A on ${sheetName}.`);
        return;
      }

      openImportPreview(pendingFileName, sheetName, drafts);
    },
    [openImportPreview, pendingFileName, pendingWorkbook],
  );

  const submitTaskImport = useCallback(async () => {
    if (!channelId) {
      showError("Project not loaded yet.");
      return;
    }

    if (!importedTasks.length) {
      showError("No tasks found to import.");
      return;
    }

    try {
      setImportingTasks(true);
      const existingTaskKeys = new Set(
        allChannelTasks.map((task) =>
          taskIdentityKey(task.title, task.description),
        ),
      );
      const tasksToImport = importedTasks.filter((task) => {
        const key = taskIdentityKey(task.name, task.description);
        if (existingTaskKeys.has(key)) return false;
        existingTaskKeys.add(key);
        return true;
      });

      if (!tasksToImport.length) {
        showError("All selected tasks already exist.");
        return;
      }

      setImportProgress({ completed: 0, total: tasksToImport.length });

      let completed = 0;
      let failed = 0;
      for (const task of tasksToImport) {
        try {
          await api.post("/channel/create-task", {
            channelId: String(channelId),
            name: task.name,
            description: task.description || "Imported from spreadsheet",
            status: task.status,
          });
          completed += 1;
        } catch {
          failed += 1;
        } finally {
          setImportProgress({
            completed: completed + failed,
            total: tasksToImport.length,
          });
        }
      }

      if (!completed) {
        showError("No tasks were imported. Please try again.");
        return;
      }

      await dispatch(fetchChannelTasks(String(channelId))).unwrap();

      if (failed > 0) {
        showError(
          `${failed} task${failed === 1 ? "" : "s"} could not be imported.`,
        );
      }

      finishImport();
      const nextStatus =
        tasksToImport.find((task) => task.status === "not-started")?.status ??
        tasksToImport[0]?.status ??
        "not-started";
      router.setParams({
        status: nextStatus,
        channelId: channelId ?? undefined,
      });
    } catch {
      // Thunks surface import errors.
    } finally {
      setImportingTasks(false);
    }
  }, [allChannelTasks, channelId, dispatch, finishImport, importedTasks]);

  const handleImportedTaskStatusSelect = useCallback(
    (value: ChannelStatusKey) => {
      if (statusPickerIndex == null) return;
      setImportedTasks((current) =>
        current.map((task, index) =>
          index === statusPickerIndex ? { ...task, status: value } : task,
        ),
      );
      setStatusPickerIndex(null);
    },
    [statusPickerIndex],
  );

  const removeImportedTask = useCallback((removeIndex: number) => {
    setImportedTasks((current) =>
      current.filter((_, index) => index !== removeIndex),
    );
    setStatusPickerIndex((current) => {
      if (current == null) return null;
      if (current === removeIndex) return null;
      return current > removeIndex ? current - 1 : current;
    });
  }, []);

  const canReturnToSheetPicker =
    !!pendingWorkbook && !!pendingFileName && sheetOptions.length > 1;

  const returnToSheetPicker = useCallback(() => {
    if (!canReturnToSheetPicker || importingTasks) return;
    setShowImport(false);
    setPickedFileName(null);
    setImportedTasks([]);
    setStatusPickerIndex(null);
    setShowSheetPicker(true);
  }, [canReturnToSheetPicker, importingTasks]);

  return (
    <SafeAreaView
      edges={isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]}
      className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
    >
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Header */}
      <PlatformAdaptiveHeader
        title={
          selectionMode ? `${selectedTaskIds.length} Selected` : "Task Boards"
        }
        backgroundColor="#F5F7FB"
        headerLeft={
          selectionMode
            ? () => (
                <Pressable
                  disabled={bulkDeleting || allVisibleSelected}
                  onPress={selectAllVisibleTasks}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Select all tasks"
                  className="px-3.5 py-1.5 rounded-full bg-[#EEF2FF] dark:bg-[#1E2949] ios:ml-2"
                  style={{
                    opacity: bulkDeleting || allVisibleSelected ? 0.55 : 1,
                  }}
                >
                  <Text
                    className="font-kumbhBold text-[13px]"
                    style={{ color: colors.primaryText }}
                  >
                    Select all
                  </Text>
                </Pressable>
              )
            : undefined
        }
        headerRight={({ tintColor }) => (
          <View className="flex-row items-center ios:mr-2" style={{ gap: 8 }}>
            {selectionMode ? (
              <>
                <Pressable
                  disabled={bulkDeleting || !channelId}
                  onPress={confirmBulkDelete}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Delete selected tasks"
                  className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 items-center justify-center"
                  style={{
                    opacity: bulkDeleting || !channelId ? 0.55 : 1,
                  }}
                >
                  {bulkDeleting ? (
                    <ActivityIndicator size="small" color="#B91C1C" />
                  ) : (
                    <Trash2 size={18} color="#DC2626" />
                  )}
                </Pressable>
                <Pressable
                  disabled={bulkDeleting}
                  onPress={clearSelection}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel task selection"
                  className="w-10 h-10 rounded-full bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E] items-center justify-center"
                  style={{ opacity: bulkDeleting ? 0.55 : 1 }}
                >
                  <X size={18} color={colors.text} />
                </Pressable>
              </>
            ) : (
              <Pressable
                disabled={
                  pickingFile || showSheetPicker || !channelId || bulkDeleting
                }
                onPress={pickTaskSheet}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Import tasks from sheet"
                className="w-10 h-10 rounded-full bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E] items-center justify-center"
                style={{
                  opacity:
                    pickingFile || showSheetPicker || !channelId || bulkDeleting
                      ? 0.55
                      : 1,
                }}
              >
                {pickingFile ? (
                  <ActivityIndicator size="small" color={PRIMARY} />
                ) : (
                  <Upload size={18} color={tintColor ?? colors.text} />
                )}
              </Pressable>
            )}
          </View>
        )}
      />

      {/* Project Summary & Search */}
      <View className="px-4 pt-2 pb-1">
        {/* <View className="rounded-[22px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] p-4 mb-3">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-row items-center flex-1 gap-2.5">
              <View className="w-9 h-9 rounded-xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
                <FolderKanban size={18} color={colors.primaryText} />
              </View>
              <View className="flex-1">
                <Text
                  className="font-kumbhBold text-[15px] text-[#111827] dark:text-slate-50"
                  numberOfLines={1}
                >
                  {channel?.name || "Project Board"}
                </Text>
                <Text className="font-kumbh text-[12px] text-[#6B7280] dark:text-slate-400">
                  {completedCount} of {totalTasksCount}{" "}
                  {totalTasksCount === 1 ? "task" : "tasks"} completed
                </Text>
              </View>
            </View>
            <View className="items-end">
              {!!channel?.code && (
                <View className="px-2.5 py-1 rounded-full bg-[#F5F7FB] dark:bg-[#1D263B] border border-gray-200/80 dark:border-[#27344E]">
                  <Text className="font-kumbhBold text-[10px] uppercase text-[#4B5563] dark:text-slate-300">
                    {channel.code}
                  </Text>
                </View>
              )}
              <Text className="font-kumbhBold text-[12px] text-[#4C5FAB] dark:text-[#93A8FF] mt-1">
                {completionPct}%
              </Text>
            </View>
          </View>

          <View className="mt-3 h-2 rounded-full bg-[#F3F4F6] dark:bg-[#1D263B] overflow-hidden">
            <View
              className="h-full rounded-full"
              style={{
                width: `${completionPct}%`,
                backgroundColor:
                  completionPct === 100 ? "#10B981" : "#4C5FAB",
              }}
            />
          </View>
        </View> */}

        <View
          className={`h-12 w-full flex-row items-center rounded-2xl border bg-white dark:bg-[#151D30] px-3.5 ${
            searchFocused
              ? "border-primary dark:border-[#93A8FF]"
              : "border-gray-200 dark:border-[#27344E]"
          }`}
        >
          <View className="mr-2.5">
            <Search
              size={17}
              color={searchFocused ? colors.primary : colors.iconMuted}
            />
          </View>
          <CustomTextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Search tasks by title, note, or assignee"
            className="h-full flex-1 text-[14px]"
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery("")}
              hitSlop={8}
              className="ml-2 h-7 w-7 rounded-full bg-[#F3F4F6] dark:bg-[#1D263B] items-center justify-center"
            >
              <X size={14} color={colors.iconMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Swipeable Tabs */}
      <SwipeableTabView
        navigationState={{ index: tabIndex, routes }}
        scrollEnabled={true}
        onIndexChange={(index) => {
          setTabIndex(index);
          const nextStatus = TABS[index]?.key;
          if (nextStatus && nextStatus !== statusKey) {
            goTab(nextStatus);
          }
        }}
        tabBarProps={{
          activeColor: colors.primary,
          inactiveColor: colors.iconMuted,
          style: {
            backgroundColor: "transparent",
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: 6,
          },
          tabStyle: {
            paddingHorizontal: 12,
            paddingVertical: 8,
          },
          renderTabLabel: ({ route, focused, color }) => {
            const count =
              filteredTasksByStatus[route.key as ChannelStatusKey]?.length ?? 0;
            return (
              <View className="flex-row items-center" style={{ gap: 6 }}>
                <Text className="font-kumbhBold text-[13px]" style={{ color }}>
                  {route.title}
                </Text>
                <View
                  className="px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: focused
                      ? "rgba(255,255,255,0.22)"
                      : isDark
                        ? "#1D263B"
                        : "#F3F4F6",
                  }}
                >
                  <Text
                    className="font-kumbhBold text-[11px]"
                    style={{
                      color: focused
                        ? "#FFFFFF"
                        : isDark
                          ? "#CBD5E1"
                          : "#4B5563",
                    }}
                  >
                    {count}
                  </Text>
                </View>
              </View>
            );
          },
        }}
        renderScene={({ route }) => {
          const tabStatus = route.key as ChannelStatusKey;
          const isActive = route.key === statusKey;
          const sceneData = listDataByStatus[tabStatus] ?? [];

          return (
            <View className="flex-1">
              {isLoading && isActive ? (
                <View className="flex-1 items-center justify-center px-5">
                  <ActivityIndicator size="small" color={PRIMARY} />
                  <Text className="mt-3 text-[#6B7280] dark:text-slate-400 font-kumbh">
                    Loading tasks...
                  </Text>
                </View>
              ) : (
                <FlatList
                  contentContainerStyle={{
                    paddingBottom: 120,
                    paddingTop: 10,
                  }}
                  data={sceneData}
                  keyExtractor={(i) => i.key}
                  renderItem={({ item }) => {
                    if (item.type === "date") {
                      return (
                        <View className="px-4 mb-2.5 mt-1 flex-row items-center">
                          <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-[#151D30] border border-gray-200/80 dark:border-[#243049]">
                            <Calendar size={12} color={colors.iconMuted} />
                            <Text className="text-[11px] text-[#4B5563] dark:text-slate-300 font-kumbhBold">
                              {formatDateLabel(item.ts)}
                            </Text>
                          </View>
                        </View>
                      );
                    }
                    const task = item.task;
                    const taskId = getTaskId(task);
                    const selected = !!(
                      taskId && selectedTaskIds.includes(taskId)
                    );

                    return (
                      <BoardCard
                        project={task.channelCode || "—"}
                        title={task.title}
                        description={task.description || ""}
                        assignees={getTaskAssigneeNames(task, memberLookup)}
                        statusLabel={
                          TABS.find((t) => t.key === task.status)?.label ??
                          task.status
                        }
                        cardBg={STATUS_META[task.status].bgColor}
                        selected={selected}
                        selectionMode={selectionMode}
                        onLongPress={() => {
                          if (!taskId) return;
                          toggleTaskSelection(taskId);
                        }}
                        onPress={() => {
                          if (!taskId) return;
                          if (selectionMode) {
                            toggleTaskSelection(taskId);
                            return;
                          }
                          setEdit(task as any);
                        }}
                      />
                    );
                  }}
                  ListEmptyComponent={
                    <View className="px-4 mt-4">
                      <View className="rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] px-6 py-8 items-center">
                        <View className="w-12 h-12 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mb-3">
                          <ClipboardList size={22} color={colors.primaryText} />
                        </View>
                        <Text className="font-kumbhBold text-[15px] text-[#111827] dark:text-slate-50 text-center">
                          {searchQuery.trim()
                            ? "No matching tasks"
                            : `No ${route.title.toLowerCase()} tasks`}
                        </Text>
                        <Text className="mt-1 font-kumbh text-[13px] text-[#6B7280] dark:text-slate-400 text-center">
                          {searchQuery.trim()
                            ? "Try adjusting your search query or switching tabs."
                            : "Create a task or import from a spreadsheet to get started."}
                        </Text>
                        {!searchQuery.trim() ? (
                          <Pressable
                            onPress={() => setShowCreate(true)}
                            className="mt-4 flex-row items-center gap-1.5 rounded-full bg-primary px-4 py-2.5"
                          >
                            <Plus size={15} color="#FFFFFF" />
                            <Text className="font-kumbhBold text-[13px] text-white">
                              Create Task
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  }
                  refreshing={
                    refreshing ||
                    (channelsStatus === "loading" && !!allChannelTasks.length)
                  }
                  onRefresh={onRefresh}
                />
              )}
            </View>
          );
        }}
      />

      <FabCreate onPress={() => setShowCreate(true)} />

      {/* Modals */}
      <Modal
        visible={showImport}
        animationType="slide"
        transparent
        presentationStyle="overFullScreen"
        onRequestClose={closeImport}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="max-h-[82%] rounded-t-[28px] bg-white dark:bg-[#151D30] px-5 pb-8 pt-3">
            <View className="w-10 h-1 bg-gray-200 dark:bg-[#27344E] rounded-full self-center mb-4" />
            <View
              className="flex-row items-center justify-between"
              style={{ gap: 10 }}
            >
              {canReturnToSheetPicker && (
                <Pressable
                  disabled={importingTasks}
                  onPress={returnToSheetPicker}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Back to sheet selection"
                  className="h-10 w-10 items-center justify-center rounded-full bg-[#F3F4F6] dark:bg-[#1D263B]"
                >
                  <ArrowLeft size={20} color={colors.text} />
                </Pressable>
              )}
              <View className="flex-1">
                <Text className="font-kumbhBold text-[19px] text-[#111827] dark:text-slate-50">
                  Import Tasks
                </Text>
                <Text className="mt-0.5 font-kumbh text-[12px] text-[#6B7280] dark:text-slate-400">
                  {pickedFileName ?? "Selected spreadsheet"}
                </Text>
              </View>
              <Pressable
                disabled={importingTasks}
                onPress={closeImport}
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-full bg-[#F3F4F6] dark:bg-[#1D263B]"
              >
                <X size={18} color={colors.text} />
              </Pressable>
            </View>

            <View className="mt-4 rounded-2xl bg-[#F5F7FB] dark:bg-[#1D263B] border border-gray-100 dark:border-[#243049] px-4 py-3">
              <Text className="font-kumbhBold text-[#111827] dark:text-slate-50">
                {importedTasks.length} task
                {importedTasks.length === 1 ? "" : "s"} found
              </Text>
              <Text className="mt-1 font-kumbh text-[12px] text-[#6B7280] dark:text-slate-400">
                {importingTasks && importProgress.total > 0
                  ? `${importProgress.completed} out of ${importProgress.total} uploaded`
                  : 'Every task starts as "Not Started" unless you change it below.'}
              </Text>
            </View>

            <ScrollView
              className="mt-4"
              style={{ maxHeight: 360 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              {importedTasks.map((task, index) => (
                <View
                  key={`${task.name}-${index}`}
                  className={`mb-2 rounded-xl border p-3 ${
                    task.alreadyExists
                      ? "border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50"
                      : "border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30]"
                  }`}
                >
                  <View
                    className="flex-row items-start justify-between"
                    style={{ gap: 12 }}
                  >
                    <Text className="flex-1 font-kumbh text-[#111827] dark:text-slate-50">
                      {index + 1}. {task.name}
                    </Text>
                    {task.alreadyExists ? (
                      <View className="rounded-full bg-amber-100 dark:bg-amber-900/50 px-2 py-1">
                        <Text className="font-kumbhBold text-[10px] text-amber-700 dark:text-amber-300">
                          Already exists
                        </Text>
                      </View>
                    ) : null}
                    <Pressable
                      disabled={importingTasks}
                      onPress={() => removeImportedTask(index)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${task.name}`}
                      className="h-9 w-9 items-center justify-center rounded-full bg-[#F3F4F6] dark:bg-[#1D263B]"
                    >
                      <X size={18} color="#f00" />
                    </Pressable>
                  </View>
                  <Text className="mt-1 font-kumbh text-[12px] text-[#6B7280] dark:text-slate-400">
                    {task.description}
                  </Text>
                  <Pressable
                    disabled={importingTasks}
                    onPress={() =>
                      setStatusPickerIndex((current) =>
                        current === index ? null : index,
                      )
                    }
                    className="mt-3 flex-row items-center justify-between rounded-xl bg-[#F3F4F6] dark:bg-[#1D263B] px-3 py-2"
                  >
                    <View>
                      <Text className="font-kumbh text-[11px] text-[#6B7280] dark:text-slate-400">
                        Status
                      </Text>
                      <Text className="font-kumbhBold text-[#111827] dark:text-slate-50">
                        {STATUS_META[task.status]?.title ??
                          task.status.replace("-", " ")}
                      </Text>
                    </View>
                    <ChevronDown size={18} color="#4C5FAB" />
                  </Pressable>
                  {statusPickerIndex === index && (
                    <View className="mt-2 overflow-hidden rounded-xl border border-gray-100 dark:border-[#243049] bg-[#F9FAFB] dark:bg-[#1D263B]">
                      {STATUS_OPTIONS.map((option) => {
                        const optionValue = option.value as ChannelStatusKey;
                        const selected = task.status === optionValue;

                        return (
                          <Pressable
                            key={option.value}
                            disabled={importingTasks}
                            onPress={() =>
                              handleImportedTaskStatusSelect(optionValue)
                            }
                            className="flex-row items-center justify-between border-b border-gray-100 dark:border-[#243049] px-3 py-3 last:border-b-0"
                            style={{
                              backgroundColor: selected
                                ? colors.primaryTint
                                : colors.surface,
                            }}
                          >
                            <Text
                              className="font-kumbh text-[13px]"
                              style={{
                                color: selected ? colors.primary : colors.text,
                              }}
                            >
                              {option.label}
                            </Text>
                            {selected && (
                              <Text className="font-kumbhBold text-[12px] text-[#4C5FAB] dark:text-[#93A8FF]">
                                Selected
                              </Text>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </View>
              ))}
              {!importedTasks.length && (
                <View className="rounded-2xl bg-[#F5F7FB] dark:bg-[#1D263B] border border-gray-100 dark:border-[#243049] px-4 py-6">
                  <Text className="text-center font-kumbhBold text-[#6B7280] dark:text-slate-400">
                    No tasks left to import.
                  </Text>
                </View>
              )}
            </ScrollView>

            <View
              className="mt-5 flex-row items-center justify-end"
              style={{ gap: 10 }}
            >
              <Pressable
                disabled={importingTasks}
                onPress={closeImport}
                className="px-4 py-3 rounded-2xl border border-gray-200 dark:border-[#27344E] bg-white dark:bg-[#151D30]"
              >
                <Text className="font-kumbhBold text-[#374151] dark:text-slate-200">
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                disabled={importingTasks || !importedTasks.length}
                onPress={submitTaskImport}
                className="min-w-[126px] items-center rounded-2xl px-5 py-3"
                style={{
                  backgroundColor: importingTasks ? "#4C5FAB99" : "#4C5FAB",
                }}
              >
                <Text className="font-kumbhBold text-white">
                  {importingTasks && importProgress.total > 0
                    ? `Importing ${importProgress.completed} / ${importProgress.total}`
                    : importingTasks
                      ? "Importing..."
                      : "Import"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <OptionSheet
        visible={showSheetPicker}
        onClose={closeSheetPicker}
        onSelect={handleSheetSelect}
        title="Select sheet"
        options={sheetOptions}
        emptyText="No sheets found"
      />
      <CreateTaskModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        defaultChannelId={channelId}
      />
      {edit && (
        <TaskDetailModal
          visible={!!edit}
          onClose={() => setEdit(null)}
          task={edit as any}
          onTaskDeleted={handleTaskDeleted}
        />
      )}
    </SafeAreaView>
  );
}
