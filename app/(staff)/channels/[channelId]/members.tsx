// app/(staff)/channels/[channelId]/members.tsx
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
    FolderKanban,
    FolderOpen,
    ListTodo,
    Plus,
    Share2,
    ShieldCheck,
    UserMinus,
    UsersRound,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Platform,
    Pressable,
    RefreshControl,
    Text,
    View,
} from "react-native";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";

import { api } from "@/api/axios";
import OptionSheet from "@/components/common/OptionSheet";
import PlatformAdaptiveHeader from "@/components/common/PlatformAdaptiveHeader";
import { useAppTheme } from "@/hooks/useAppTheme";
import { adminAddChannelMember } from "@/redux/admin/admin.thunks";
import type { ChannelLink } from "@/redux/channelLinks/channelLinks.types";
import type { ChannelNote } from "@/redux/channelNotes/channelNotes.types";
import { selectChannelById } from "@/redux/channels/channels.slice";
import {
    fetchChannelById,
    removeMemberFromChannel,
} from "@/redux/channels/channels.thunks";
import type { ChannelResource } from "@/redux/channels/resources.types";
import { selectUser } from "@/redux/user/user.slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { generateChannelSummaryReport } from "@/utils/channelSummary";
import { isAdminLikeRole } from "@/utils/roles";

type MemberItem = {
    id: string;
    username: string;
    avatar?: string | null;
    role?: string | null;
    channelType?: string | null;
};

type EligibleUser = {
    _id: string;
    fullname?: string;
    username?: string;
    email?: string;
    role?: string;
    profilePicture?: string | null;
};

function initialsFrom(value?: string | null) {
    const s = String(value ?? "").trim();
    if (!s) return "??";
    const [a, b] = s.split(/\s+/);
    return ((a?.[0] ?? "") + (b?.[0] ?? "")).toUpperCase() || "?";
}

function formatRole(role?: string | null) {
    const value = String(role || "member").trim();
    if (!value) return "Member";
    return value
        .split(/[-_\s]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
}

function QuickActionTile({
    label,
    icon,
    onPress,
    disabled,
}: {
    label: string;
    icon: React.ReactNode;
    onPress: () => void;
    disabled?: boolean;
}) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={{ opacity: disabled ? 0.65 : 1 }}
            className="flex-1 items-center justify-center rounded-[20px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] py-3.5 px-2 active:opacity-85"
        >
            <View className="h-9 w-9 rounded-xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mb-1.5">
                {icon}
            </View>
            <Text
                className="text-[12px] font-kumbhBold text-[#111827] dark:text-slate-100"
                numberOfLines={1}
            >
                {label}
            </Text>
        </Pressable>
    );
}

function fmtDate(d?: string | Date | null) {
    if (!d) return "—";
    const date = typeof d === "string" ? new Date(d) : d;
    if (!date || Number.isNaN(date.getTime())) return "—";
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
}

function escapeHtml(input?: string | number | null) {
    if (input === null || input === undefined) return "";
    return String(input)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function statusBadgeColor(s?: string) {
    switch (String(s || "").toLowerCase()) {
        case "completed":
            return "#16a34a";
        case "in-progress":
            return "#f59e0b";
        case "not-started":
            return "#9ca3af";
        case "canceled":
            return "#ef4444";
        default:
            return "#6b7280";
    }
}

function detectResourceCategory(resource: ChannelResource) {
    const explicit = String(resource.category ?? "").toLowerCase();
    if (explicit) return explicit;
    const mime = String(resource.mime || resource.mimetype || "").toLowerCase();
    if (mime.startsWith("image/")) return "image";
    if (mime.startsWith("audio/")) return "audio";
    if (mime.startsWith("video/")) return "video";
    if (mime.includes("pdf") || mime.includes("document")) return "document";
    const name = String(resource.name || "").toLowerCase();
    const url = String(resource.resourceUpload || "").toLowerCase();
    if (/\.(png|jpg|jpeg|gif|webp|bmp|svg)$/.test(name + url)) return "image";
    if (/\.(mp3|wav|m4a|aac|ogg)$/.test(name + url)) return "audio";
    if (/\.(mp4|mov|avi|mkv|webm)$/.test(name + url)) return "video";
    if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt)$/.test(name + url))
        return "document";
    return "other";
}

function resolvePdfUrl(pathOrUrl: string) {
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    const base = (api.defaults.baseURL ?? "").replace(/\/+$/, "");
    const path = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
    return `${base}${path}`;
}

function htmlForSingleChannelReport(payload: {
    channelName: string;
    channelCode?: string;
    generatedAt: Date;
    createdAt?: string;
    createdBy?: string;
    members: MemberItem[];
    tasks: {
        _id: string;
        name: string;
        description?: string | null;
        status?: string;
        createdAt?: string;
        updatedAt?: string;
        dueDate?: string;
        due_date?: string;
    }[];
    resources: ChannelResource[];
    links: ChannelLink[];
    notes: ChannelNote[];
}) {
    const {
        channelName,
        channelCode,
        generatedAt,
        createdAt,
        createdBy,
        members,
        tasks,
        resources,
        links,
        notes,
    } = payload;

    const taskRows =
        tasks.length > 0
            ? tasks
                  .map((t, i) => {
                      const due = t.dueDate || t.due_date;
                      return `
              <tr>
                <td>${i + 1}</td>
                <td class="task-title">${escapeHtml(t.name || "Untitled Task")}</td>
                <td><span class="status-pill" style="background:${statusBadgeColor(
                    t.status,
                )};color:#fff;">${escapeHtml(t.status || "unknown")}</span></td>
                <td>${escapeHtml(fmtDate(t.createdAt))}</td>
                <td>${escapeHtml(fmtDate(t.updatedAt))}</td>
                <td>${escapeHtml(fmtDate(due))}</td>
                <td>${escapeHtml(t.description || "—")}</td>
              </tr>
            `;
                  })
                  .join("")
            : `<tr><td colspan="7" class="empty-row">No tasks found.</td></tr>`;

    const resourceRows =
        resources.length > 0
            ? resources
                  .map(
                      (r, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${escapeHtml(r.name || "Untitled")}</td>
                <td>${escapeHtml(detectResourceCategory(r))}</td>
                <td>${escapeHtml(r.description || "—")}</td>
                <td>${escapeHtml(r.resourceUpload || "—")}</td>
              </tr>
            `,
                  )
                  .join("")
            : `<tr><td colspan="5" class="empty-row">No resources found.</td></tr>`;

    const linksMarkup =
        links.length > 0
            ? links
                  .map(
                      (l) => `
              <li class="ln-item">
                <div class="ln-title">${escapeHtml(l.title || "Link")}</div>
                <div class="ln-url">${escapeHtml(l.url)}</div>
                ${
                    l.description
                        ? `<div class="ln-desc">${escapeHtml(l.description)}</div>`
                        : ""
                }
              </li>
            `,
                  )
                  .join("")
            : `<li class="ln-empty">No links</li>`;

    const notesMarkup =
        notes.length > 0
            ? notes
                  .map(
                      (n) => `
              <li class="ln-item">
                <div class="ln-title">${escapeHtml(n.title || "Untitled Note")}</div>
                <div class="ln-desc">${escapeHtml(n.description || "—")}</div>
              </li>
            `,
                  )
                  .join("")
            : `<li class="ln-empty">No notes</li>`;

    const memberMarkup =
        members.length > 0
            ? members
                  .map(
                      (m) =>
                          `<span class="member-chip">${escapeHtml(m.username || "Member")}</span>`,
                  )
                  .join("")
            : `<span class="ln-empty">No members found</span>`;

    const completed = tasks.filter((t) => t.status === "completed").length;
    const inProgress = tasks.filter((t) => t.status === "in-progress").length;
    const notStarted = tasks.filter((t) => t.status === "not-started").length;
    const canceled = tasks.filter((t) => t.status === "canceled").length;

    const narrativeLines = (() => {
        if (!tasks.length) {
            return [
                "No tasks were recorded for this project in the selected period.",
                "Add tasks with owners and due dates to improve tracking.",
            ];
        }
        const completionRate = tasks.length
            ? Math.round((completed / tasks.length) * 100)
            : 0;
        return [
            `This report summarizes ${tasks.length} task${tasks.length === 1 ? "" : "s"} for ${escapeHtml(channelName)}.`,
            `${completed} completed, ${inProgress} in progress, ${notStarted} not started, and ${canceled} canceled.`,
            `Completion rate is ${completionRate}%.`,
            `${resources.length} resource${resources.length === 1 ? "" : "s"}, ${links.length} link${links.length === 1 ? "" : "s"}, and ${notes.length} note${notes.length === 1 ? "" : "s"} were logged.`,
        ];
    })();

    const nextSteps = (() => {
        const steps: string[] = [];
        if (notStarted > 0)
            steps.push("Prioritize not-started tasks and assign owners.");
        if (inProgress > 0)
            steps.push("Review in-progress tasks for blockers.");
        if (canceled > 0)
            steps.push("Revisit canceled items to confirm scope changes.");
        steps.push("Confirm upcoming milestones and due dates.");
        return steps;
    })();

    const contextObjectives = [
        "Summarize project execution in plain language for stakeholders.",
        "Highlight delivery momentum, risks, and resource activity.",
        "Provide a clear next‑step plan for the upcoming period.",
    ];

    const highlights = (() => {
        if (!tasks.length) {
            return [
                "No activity recorded in the selected period.",
                "Consider broadening the date range to capture milestones.",
            ];
        }
        const items: string[] = [];
        if (completed > 0)
            items.push(
                `${completed} task${completed === 1 ? "" : "s"} completed.`,
            );
        if (inProgress > 0)
            items.push(
                `${inProgress} task${inProgress === 1 ? "" : "s"} in progress.`,
            );
        if (resources.length > 0)
            items.push(
                `${resources.length} resource${resources.length === 1 ? "" : "s"} uploaded.`,
            );
        return items;
    })();

    const risks = (() => {
        const items: string[] = [];
        if (notStarted > 0)
            items.push(
                `${notStarted} task${notStarted === 1 ? "" : "s"} not started yet.`,
            );
        if (canceled > 0)
            items.push(
                `${canceled} task${canceled === 1 ? "" : "s"} canceled.`,
            );
        if (items.length === 0)
            items.push("No critical risks identified in this period.");
        return items;
    })();

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Channel Report</title>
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
    max-width: 1020px;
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
    color: #6b7280;
    font-size: 14px;
    margin-top: 4px;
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
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 12px 20px;
    font-size: 13px;
    color: #475467;
  }
  .member-row {
    margin-top: 16px;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .member-chip {
    border-radius: 999px;
    padding: 5px 12px;
    font-size: 12px;
    background: #f1f5f9;
    color: #0f172a;
  }
  .stat-grid {
    margin-top: 24px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 14px;
  }
  .stat-card {
    border: 1px solid #e5e7eb;
    border-radius: 18px;
    padding: 14px;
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
  .narrative {
    margin-top: 20px;
    padding: 16px 18px;
    border-radius: 20px;
    background: #f8fafc;
    border: 1px solid #e5e7eb;
    color: #1f2937;
    font-size: 13px;
    line-height: 1.55;
  }
  .snapshot-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 10px;
    font-size: 12px;
  }
  .snapshot-table td {
    padding: 6px 8px;
    border: 1px solid #e5e7eb;
    background: #fff;
  }
  .snapshot-table td.label {
    color: #6b7280;
    width: 45%;
    font-weight: 600;
  }
  .narrative h3 {
    margin: 0 0 10px 0;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #374151;
  }
  .narrative ul {
    margin: 8px 0 0 16px;
    padding: 0;
  }
  .narrative li {
    margin-bottom: 6px;
  }
  .section {
    margin-top: 32px;
  }
  .section-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    font-weight: 600;
    font-size: 16px;
  }
  .muted {
    color: #6b7280;
    font-size: 12px;
  }
  .table-wrapper {
    margin-top: 12px;
    border-radius: 20px;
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
    vertical-align: middle;
  }
  tbody tr:nth-child(odd) {
    background: #f8fafc;
  }
  .task-title {
    font-weight: 600;
    color: #0f172a;
  }
  .status-pill {
    border-radius: 999px;
    padding: 4px 12px;
    font-size: 11px;
    text-transform: capitalize;
    letter-spacing: 0.04em;
    display: inline-flex;
    align-items: center;
  }
  .empty-row {
    text-align: center;
    padding: 24px 0;
    color: #6b7280;
  }
  .ln-grid {
    margin-top: 12px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 14px;
  }
  .ln-card {
    background: #fff;
    border: 1px solid #e5e7eb;
    border-radius: 18px;
    padding: 14px 16px;
  }
  .ln-subtitle {
    font-size: 12px;
    color: #6b7280;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    margin-bottom: 6px;
  }
  .ln-list {
    margin: 0;
    padding-left: 16px;
  }
  .ln-item {
    margin-bottom: 8px;
  }
  .ln-title {
    font-weight: 600;
    color: #111827;
    margin-bottom: 2px;
  }
  .ln-url {
    font-size: 12px;
    color: #2563eb;
    word-break: break-all;
  }
  .ln-desc {
    font-size: 12px;
    color: #6b7280;
  }
  .ln-empty {
    font-size: 12px;
    color: #9ca3af;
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
          <div class="h1">Project Work Report</div>
          <div class="brand-subtitle">${escapeHtml(channelName)}</div>
        </div>
        <div class="header-chips">
          <div class="chip">HEXAVIA</div>
          <div class="chip subtle">Single Project</div>
        </div>
      </div>

      <div class="report-meta">
        <div><strong>Project:</strong> ${escapeHtml(channelName)}</div>
        <div><strong>Code:</strong> ${escapeHtml(channelCode || "—")}</div>
        <div><strong>Owner:</strong> ${escapeHtml(createdBy || "—")}</div>
        <div><strong>Created:</strong> ${escapeHtml(fmtDate(createdAt))}</div>
        <div><strong>Generated:</strong> ${escapeHtml(fmtDate(generatedAt))}</div>
      </div>

      <div class="member-row">
        ${memberMarkup}
      </div>

      <div class="narrative">
        <h3>1. Executive Summary</h3>
        ${narrativeLines.map((line) => `<div>${line}</div>`).join("")}

        <h3 style="margin-top:14px;">High-level Status Snapshot</h3>
        <table class="snapshot-table">
          <tr><td class="label">Completion rate</td><td>${tasks.length ? Math.round((completed / tasks.length) * 100) : 0}%</td></tr>
          <tr><td class="label">In progress</td><td>${inProgress}</td></tr>
          <tr><td class="label">Not started</td><td>${notStarted}</td></tr>
          <tr><td class="label">Resources logged</td><td>${resources.length}</td></tr>
        </table>

        <h3 style="margin-top:14px;">2. Project Context & Objectives</h3>
        <ul>
          ${contextObjectives.map((line) => `<li>${line}</li>`).join("")}
        </ul>

        <h3 style="margin-top:14px;">3. Highlights</h3>
        <ul>
          ${highlights.map((line) => `<li>${line}</li>`).join("")}
        </ul>

        <h3 style="margin-top:14px;">4. Risks & Blockers</h3>
        <ul>
          ${risks.map((line) => `<li>${line}</li>`).join("")}
        </ul>

        <h3 style="margin-top:14px;">5. Next Steps</h3>
        <ul>
          ${nextSteps.map((step) => `<li>${step}</li>`).join("")}
        </ul>
      </div>

      <div class="stat-grid">
        <div class="stat-card"><div class="label">Total Tasks</div><div class="value">${tasks.length}</div></div>
        <div class="stat-card"><div class="label">Completed</div><div class="value">${completed}</div></div>
        <div class="stat-card"><div class="label">In Progress</div><div class="value">${inProgress}</div></div>
        <div class="stat-card"><div class="label">Not Started</div><div class="value">${notStarted}</div></div>
        <div class="stat-card"><div class="label">Canceled</div><div class="value">${canceled}</div></div>
        <div class="stat-card"><div class="label">Resources</div><div class="value">${resources.length}</div></div>
        <div class="stat-card"><div class="label">Links</div><div class="value">${links.length}</div></div>
        <div class="stat-card"><div class="label">Notes</div><div class="value">${notes.length}</div></div>
      </div>

      <div class="section">
        <div class="section-heading">
          <div>Tasks</div>
          <div class="muted">Task board snapshot</div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Task</th>
                <th>Status</th>
                <th>Created</th>
                <th>Updated</th>
                <th>Due</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>${taskRows}</tbody>
          </table>
        </div>
      </div>

      <div class="section">
        <div class="section-heading">
          <div>Resources</div>
          <div class="muted">Uploaded files and media</div>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Category</th>
                <th>Description</th>
                <th>URL</th>
              </tr>
            </thead>
            <tbody>${resourceRows}</tbody>
          </table>
        </div>
      </div>

      <div class="section">
        <div class="section-heading">
          <div>Links & Notes</div>
          <div class="muted">Knowledge captured in channel</div>
        </div>
        <div class="ln-grid">
          <div class="ln-card">
            <div class="ln-subtitle">Links</div>
            <ul class="ln-list">${linksMarkup}</ul>
          </div>
          <div class="ln-card">
            <div class="ln-subtitle">Notes</div>
            <ul class="ln-list">${notesMarkup}</ul>
          </div>
        </div>
      </div>

      <div class="footer">Hexavia • Auto-generated channel report</div>
    </div>
  </div>
</body>
</html>`;
}

function RowMember({
    item,
    onPress,
    onRemove,
    canRemove,
    isRemoving,
    isFirst,
    isLast,
}: {
    item: MemberItem;
    onPress?: () => void;
    onRemove?: () => void;
    canRemove?: boolean;
    isRemoving?: boolean;
    isFirst: boolean;
    isLast: boolean;
}) {
    const { isDark, colors } = useAppTheme();
    const displayRole = formatRole(item.role);
    const isAdminLike = [
        "admin",
        "super-admin",
        "supervisor",
        "clientservice",
        "owner",
    ].includes(String(item.role || "").toLowerCase());

    return (
        <View
            className={`mx-4 bg-white dark:bg-[#151D30] border-x border-gray-100 dark:border-[#243049] ${
                isFirst ? "rounded-t-[24px] border-t" : ""
            } ${isLast ? "rounded-b-[24px] border-b" : ""}`}
        >
            <View className="px-4 py-3 flex-row items-center">
                <Pressable
                    onPress={onPress}
                    className="flex-row items-center flex-1 active:opacity-80"
                    disabled={!onPress}
                >
                    {item.avatar ? (
                        <Image
                            source={{ uri: item.avatar }}
                            className="w-10 h-10 rounded-full"
                        />
                    ) : (
                        <View className="w-10 h-10 rounded-full bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
                            <Text className="text-[13px] text-[#4C5FAB] dark:text-[#93A8FF] font-kumbhBold">
                                {initialsFrom(item.username)}
                            </Text>
                        </View>
                    )}
                    <View className="ml-3 flex-1">
                        <Text
                            className="text-[14px] text-[#111827] dark:text-slate-50 font-kumbhBold"
                            numberOfLines={1}
                        >
                            {item.username || "Member"}
                        </Text>
                        <View className="mt-0.5 flex-row items-center">
                            {isAdminLike && (
                                <ShieldCheck
                                    size={12}
                                    color={colors.primary}
                                    style={{ marginRight: 4 }}
                                />
                            )}
                            <Text className="text-[12px] text-[#6B7280] dark:text-slate-400 font-kumbh">
                                {displayRole}
                            </Text>
                        </View>
                    </View>
                </Pressable>

                {canRemove && (
                    <Pressable
                        onPress={onRemove}
                        disabled={isRemoving}
                        className="h-8 w-8 bg-red-50 dark:bg-red-950/50 border border-red-100 dark:border-red-900/60 rounded-full items-center justify-center active:bg-red-100"
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${item.username || "member"}`}
                    >
                        {isRemoving ? (
                            <ActivityIndicator
                                size="small"
                                color={isDark ? "#FCA5A5" : "#dc2626"}
                            />
                        ) : (
                            <UserMinus
                                size={15}
                                color={isDark ? "#FCA5A5" : "#dc2626"}
                            />
                        )}
                    </Pressable>
                )}
            </View>
            {!isLast && (
                <View className="mx-4 h-px bg-gray-100 dark:bg-[#243049]" />
            )}
        </View>
    );
}

export default function ChannelInfoScreen() {
    const { isDark, colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { channelId: rawId } = useLocalSearchParams<{ channelId: string }>();
    const channelId = typeof rawId === "string" ? rawId : rawId?.[0];

    const dispatch = useAppDispatch();
    const router = useRouter();

    const me = useAppSelector(selectUser);

    const channel = useAppSelector(selectChannelById(channelId || ""));
    const [refreshing, setRefreshing] = useState(false);
    const [removingId, setRemovingId] = useState<string | null>(null);
    const [isAddSheetVisible, setAddSheetVisible] = useState(false);
    const [isGeneratingReport, setIsGeneratingReport] = useState(false);

    const onRefresh = useCallback(async () => {
        if (!channelId) return;
        setRefreshing(true);
        try {
            await dispatch(fetchChannelById(channelId)).unwrap();
        } finally {
            setRefreshing(false);
        }
    }, [dispatch, channelId]);

    const meRole = (me?.role ?? "").toLowerCase();
    const isChannelOwner =
        !!channel &&
        !!me?._id &&
        String(
            (channel as any)?.createdBy?._id ??
                (channel as any)?.createdBy ??
                "",
        ) === String(me._id);
    const canManageMembers = isAdminLikeRole(meRole) || isChannelOwner;
    const meId = me?._id ? String(me._id) : null;
    const [eligibleUsers, setEligibleUsers] = useState<EligibleUser[]>([]);
    const isAddingMember = useAppSelector((state) => state.admin.addingMember);

    const tryRemoveMember = useCallback(
        async (member: MemberItem) => {
            if (!channelId) return;
            const rawType = (member.channelType || "normal").toLowerCase();
            const type = rawType === "member" ? "normal" : rawType;
            setRemovingId(member.id);
            try {
                await dispatch(
                    removeMemberFromChannel({
                        channelId,
                        userId: member.id,
                        type,
                    }),
                ).unwrap();
                await dispatch(fetchChannelById(channelId)).unwrap();
            } catch (err) {
                console.warn("[channel/remove-member] failed", err);
            } finally {
                setRemovingId(null);
            }
        },
        [dispatch, channelId],
    );

    const confirmRemove = useCallback(
        (member: MemberItem) => {
            if (!member?.id || !channelId) return;
            Alert.alert(
                "Remove member",
                `Remove ${member.username || "this member"} from the channel?`,
                [
                    { text: "Cancel", style: "cancel" },
                    {
                        text: "Remove",
                        style: "destructive",
                        onPress: () => tryRemoveMember(member),
                    },
                ],
            );
        },
        [channelId, tryRemoveMember],
    );

    const loadEligibleUsers = useCallback(async () => {
        if (!canManageMembers || !channelId) {
            setEligibleUsers([]);
            return [] as EligibleUser[];
        }

        try {
            const { data } = await api.get<{ data?: EligibleUser[] }>(
                `/channel/${channelId}/eligible-users`,
            );
            const nextUsers = data?.data ?? [];
            setEligibleUsers(nextUsers);
            return nextUsers;
        } catch (error) {
            console.warn("[channel/eligible-users] failed", error);
            setEligibleUsers([]);
            return [] as EligibleUser[];
        }
    }, [canManageMembers, channelId]);

    useEffect(() => {
        void loadEligibleUsers();
    }, [loadEligibleUsers]);

    const members: MemberItem[] = useMemo(() => {
        if (!channel) return [];

        const rawMembers = Array.isArray((channel as any)?.members)
            ? (channel as any).members
            : [];

        const normalizeMember = (m: any, idx: number): MemberItem | null => {
            const profile =
                m?._id && typeof m._id === "object"
                    ? m._id
                    : m?.user && typeof m.user === "object"
                      ? m.user
                      : m?.member && typeof m.member === "object"
                        ? m.member
                        : m &&
                            typeof m === "object" &&
                            ("fullname" in m ||
                                "name" in m ||
                                "username" in m ||
                                "email" in m)
                          ? m
                          : {};

            const directMemberId =
                typeof m?._id === "string"
                    ? m._id
                    : m?._id && typeof m._id === "object"
                      ? !(
                            "fullname" in m._id ||
                            "name" in m._id ||
                            "username" in m._id ||
                            "email" in m._id ||
                            "profilePicture" in m._id
                        )
                          ? String(m._id)
                          : undefined
                      : undefined;

            const rawUserId =
                profile?._id ??
                profile?.id ??
                m?.userId ??
                m?.memberId ??
                directMemberId ??
                undefined;

            const hasRealUserId =
                !!rawUserId &&
                String(rawUserId).trim() !== "" &&
                !/^member-\d+$/i.test(String(rawUserId));

            const userId = hasRealUserId ? String(rawUserId) : null;

            const username =
                profile?.fullname ??
                profile?.name ??
                profile?.username ??
                profile?.email ??
                m?.fullname ??
                m?.name ??
                m?.username ??
                m?.email ??
                m?.displayName ??
                (userId ? "Member" : null);
            if (!userId || !username) return null;

            return {
                id: String(userId),
                username: String(username),
                avatar:
                    profile?.profilePicture ??
                    profile?.avatar ??
                    m?.profilePicture ??
                    m?.avatar ??
                    null,
                role: profile?.role ?? m?.role ?? "member",
                channelType: String(m?.type ?? m?.memberType ?? "normal"),
            };
        };

        if (rawMembers.length > 0) {
            const deduped = new Map<string, MemberItem>();

            rawMembers.forEach((member: any, idx: number) => {
                const normalized = normalizeMember(member, idx);
                if (!normalized) return;
                if (!deduped.has(normalized.id)) {
                    deduped.set(normalized.id, normalized);
                }
            });

            return Array.from(deduped.values());
        }

        const byId = new Map<string, MemberItem>();

        const cb = (channel as any).createdBy;
        if (cb) {
            const id = String(typeof cb === "string" ? cb : (cb?._id ?? ""));
            if (id) {
                byId.set(id, {
                    id,
                    username:
                        (typeof cb === "string"
                            ? "Owner"
                            : cb?.username ||
                              cb?.name ||
                              cb?.email ||
                              "Owner") + " (Owner)",
                    avatar: (cb as any)?.profilePicture ?? null,
                    role: "owner",
                });
            }
        }

        const resArr: any[] = Array.isArray((channel as any)?.resources)
            ? (channel as any).resources
            : [];
        for (const r of resArr) {
            const uid = r?.addedBy ? String(r.addedBy) : "";
            if (!uid) continue;
            if (!byId.has(uid)) {
                byId.set(uid, {
                    id: uid,
                    username:
                        uid === (typeof cb === "string" ? cb : cb?._id)
                            ? (cb?.username ||
                                  cb?.name ||
                                  cb?.email ||
                                  "Owner") + " (Owner)"
                            : "Admin",
                    avatar: null,
                    role: "admin",
                });
            }
        }

        if (me?._id && !byId.has(String(me._id))) {
            byId.set(String(me._id), {
                id: String(me._id),
                username: me?.fullname || me?.username || me?.email || "You",
                avatar: (me as any)?.profilePicture ?? null,
                role: "you",
            });
        }

        return Array.from(byId.values());
    }, [channel, me]);

    const availableAddUsers = useMemo(() => {
        const memberIds = new Set(members.map((m) => m.id));
        const ownerId =
            channel && (channel as any)?.createdBy
                ? String(
                      typeof (channel as any).createdBy === "string"
                          ? (channel as any).createdBy
                          : ((channel as any).createdBy?._id ?? ""),
                  )
                : "";

        return eligibleUsers.filter((user) => {
            if (!user?._id) return false;
            const userId = String(user._id);
            return userId !== ownerId && !memberIds.has(userId);
        });
    }, [channel, eligibleUsers, members]);

    const addUserOptions = useMemo(() => {
        return availableAddUsers.map((user) => {
            const displayRole = user.role ?? "member";
            const displayName =
                user.fullname || user.username || user.email || "User";
            return {
                value: user._id,
                label: `${displayName} (${displayRole})`,
            };
        });
    }, [availableAddUsers]);

    const handleOpenAddMember = useCallback(async () => {
        const latestUsers = await loadEligibleUsers();
        const nextOptions = latestUsers.filter((user) => {
            if (!user?._id) return false;
            const memberIds = new Set(members.map((m) => String(m.id)));
            const ownerId =
                channel && (channel as any)?.createdBy
                    ? String(
                          typeof (channel as any).createdBy === "string"
                              ? (channel as any).createdBy
                              : ((channel as any).createdBy?._id ?? ""),
                      )
                    : "";
            return (
                String(user._id) !== ownerId && !memberIds.has(String(user._id))
            );
        });

        if (nextOptions.length === 0) {
            Alert.alert(
                "No eligible users available",
                "No users are currently available to add to this channel.",
            );
            return;
        }
        setAddSheetVisible(true);
    }, [channel, loadEligibleUsers, members]);

    const handleAddMember = useCallback(
        async (value: string | number) => {
            if (!channelId) return;
            const channelCode = (channel as any)?.code ?? channelId;
            if (!channelCode) {
                Alert.alert(
                    "Missing channel code",
                    "Cannot add members because the channel has no code.",
                );
                return;
            }

            try {
                await dispatch(
                    adminAddChannelMember({
                        code: String(channelCode),
                        userId: String(value),
                        type: "pm",
                        channelId: String(channelId),
                    }),
                ).unwrap();
            } catch (err) {
                console.warn("[admin/add-channel-member] failed", err);
            } finally {
                try {
                    await dispatch(fetchChannelById(channelId)).unwrap();
                    await loadEligibleUsers();
                } catch {}
            }
        },
        [channel, channelId, dispatch, loadEligibleUsers],
    );

    const isLoading = !channel && !!channelId;
    const ownerName =
        typeof (channel as any)?.createdBy === "string"
            ? (channel as any).createdBy
            : (channel as any)?.createdBy?.username ||
              (channel as any)?.createdBy?.name ||
              "Unknown";
    const createdDate = (channel as any)?.createdAt
        ? new Date((channel as any).createdAt).toLocaleDateString()
        : "—";

    const handleGenerateReport = useCallback(async () => {
        if (!channelId || !channel) return;

        setIsGeneratingReport(true);
        try {
            await generateChannelSummaryReport({ channelId });

            router.push({
                pathname: "/(admin)/report/[channelId]" as any,
                params: {
                    channelId,
                    title: `Export Report - ${channel.name || "Channel"}`,
                },
            });
            return;
        } catch (endpointErr: any) {
            // Local HTML fallback commented out — navigate failure is reported.
            /*
            try {
                const latestChannel = await dispatch(
                    fetchChannelById(channelId),
                ).unwrap();
                const [links, notes] = await Promise.all([
                    dispatch(fetchChannelLinks(channelId))
                        .unwrap()
                        .catch(() => [] as ChannelLink[]),
                    dispatch(fetchChannelNotes(channelId))
                        .unwrap()
                        .catch(() => [] as ChannelNote[]),
                ]);

                const ownerName =
                    typeof (latestChannel as any)?.createdBy === "string"
                        ? String((latestChannel as any).createdBy)
                        : (latestChannel as any)?.createdBy?.username ||
                          (latestChannel as any)?.createdBy?.name ||
                          (latestChannel as any)?.createdBy?.email ||
                          "Unknown";

                const html = htmlForSingleChannelReport({
                    channelName: latestChannel.name || "Channel",
                    channelCode: (latestChannel as any)?.code,
                    generatedAt: new Date(),
                    createdAt: (latestChannel as any)?.createdAt,
                    createdBy: ownerName,
                    members,
                    tasks: Array.isArray((latestChannel as any)?.tasks)
                        ? ((latestChannel as any).tasks as any[])
                        : [],
                    resources: Array.isArray((latestChannel as any)?.resources)
                        ? ((latestChannel as any)
                              .resources as ChannelResource[])
                        : [],
                    links: Array.isArray(links) ? links : [],
                    notes: Array.isArray(notes) ? notes : [],
                });

                if (Platform.OS === "web") {
                    await Print.printAsync({ html });
                } else {
                    const file = await Print.printToFileAsync({ html });
                    const safeName = slugifyFilename(
                        latestChannel.name || "Project",
                    );
                    const stamp = new Date().toISOString().slice(0, 10);
                    const namedUri = `${FileSystem.cacheDirectory}${safeName}_${stamp}.pdf`;
                    try {
                        await FileSystem.moveAsync({ from: file.uri, to: namedUri });
                    } catch {
                        // keep original uri if rename fails
                    }
                    const canShare = await Sharing.isAvailableAsync();
                    if (canShare) {
                        await Sharing.shareAsync(
                            (await FileSystem.getInfoAsync(namedUri)).exists
                                ? namedUri
                                : file.uri,
                            {
                                UTI: "com.adobe.pdf",
                                mimeType: "application/pdf",
                                dialogTitle: `Export Report - ${latestChannel.name || "Channel"}`,
                            },
                        );
                    }
                }
            } catch (fallbackErr: any) {
                // fallback suppressed during refactor
            }
            */

            Alert.alert(
                "Generate report failed",
                endpointErr?.message ||
                    endpointErr?.response?.data?.message ||
                    String(endpointErr) ||
                    "Please try again.",
            );
        } finally {
            setIsGeneratingReport(false);
        }
    }, [channelId, channel, router]);

    const isIOS = Platform.OS === "ios";
    const metaSummary = [
        (channel as any)?.createdBy ? `By ${ownerName}` : null,
        createdDate !== "—" ? `Created ${createdDate}` : null,
    ]
        .filter(Boolean)
        .join(" • ");

    const header = (
        <View className="px-4 pt-3 pb-3">
            {/* Compact Hero Card */}
            <View className="items-center rounded-[26px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] px-5 py-6">
                <View className="h-14 w-14 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center">
                    <FolderKanban size={26} color={colors.primary} />
                </View>

                <Text
                    className="mt-3.5 text-center text-[20px] text-[#111827] dark:text-slate-50 font-kumbhBold"
                    numberOfLines={2}
                >
                    {channel?.name ?? "Channel"}
                </Text>

                {!!(channel as any)?.code || metaSummary ? (
                    <View className="mt-2 flex-row flex-wrap items-center justify-center gap-2">
                        {!!(channel as any)?.code && (
                            <View className="rounded-lg bg-[#EEF2FF] dark:bg-[#1E2949] px-2.5 py-1">
                                <Text className="text-primary dark:text-[#93A8FF] text-[11px] font-kumbhBold tracking-wider">
                                    {(channel as any).code}
                                </Text>
                            </View>
                        )}
                        {metaSummary ? (
                            <Text className="text-[12px] font-kumbh text-[#6B7280] dark:text-slate-400">
                                {metaSummary}
                            </Text>
                        ) : null}
                    </View>
                ) : null}

                {!!channel?.description && (
                    <Text
                        className="mt-3 text-center text-[13px] text-[#4B5563] dark:text-slate-300 leading-5 font-kumbh"
                        numberOfLines={3}
                    >
                        {channel.description}
                    </Text>
                )}
            </View>

            {/* Quick Actions Row */}
            <View className="flex-row gap-2.5 mt-3">
                <QuickActionTile
                    label="Resources"
                    icon={<FolderOpen size={18} color={colors.primary} />}
                    onPress={() =>
                        router.push({
                            pathname:
                                "/(staff)/channels/[channelId]/resources" as any,
                            params: { channelId },
                        })
                    }
                />

                <QuickActionTile
                    label="Tasks"
                    icon={<ListTodo size={18} color={colors.primary} />}
                    onPress={() =>
                        router.push({
                            pathname:
                                "/(staff)/channels/[channelId]/tasks" as any,
                            params: { channelId },
                        })
                    }
                />

                <QuickActionTile
                    label={isGeneratingReport ? "Working..." : "Report"}
                    disabled={isGeneratingReport}
                    icon={
                        isGeneratingReport ? (
                            <ActivityIndicator
                                size="small"
                                color={colors.primary}
                            />
                        ) : (
                            <Share2 size={18} color={colors.primary} />
                        )
                    }
                    onPress={handleGenerateReport}
                />
            </View>

            {/* Members Section Header */}
            <View className="flex-row items-center justify-between mt-5 mb-1 px-1">
                <View className="flex-row items-center gap-2">
                    <Text className="text-[15px] text-[#111827] dark:text-slate-50 font-kumbhBold">
                        Members
                    </Text>
                    <View className="rounded-full bg-[#EEF2FF] dark:bg-[#1E2949] px-2.5 py-0.5">
                        <Text className="text-[11px] font-kumbhBold text-primary dark:text-[#93A8FF]">
                            {members.length}
                        </Text>
                    </View>
                </View>

                {canManageMembers && (
                    <Pressable
                        onPress={handleOpenAddMember}
                        disabled={isAddingMember}
                        className="flex-row items-center gap-1 rounded-full bg-white dark:bg-[#151D30] border border-gray-200 dark:border-[#27344E] px-3 py-1.5 active:opacity-80"
                    >
                        {isAddingMember ? (
                            <ActivityIndicator
                                size="small"
                                color={colors.primary}
                            />
                        ) : (
                            <Plus size={14} color={colors.primary} />
                        )}
                        <Text className="text-[12px] font-kumbhBold text-primary dark:text-[#93A8FF]">
                            Add
                        </Text>
                    </Pressable>
                )}
            </View>
        </View>
    );

    if (isLoading) {
        return (
            <SafeAreaView
                edges={
                    isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]
                }
                className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
            >
                <StatusBar style={isDark ? "light" : "dark"} />
                <PlatformAdaptiveHeader
                    title="Channel Info"
                    backgroundColor="#F5F7FB"
                />
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color={colors.primary} />
                    <Text className="text-[#6B7280] dark:text-slate-400 mt-3 font-kumbh">
                        Loading channel…
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView
            edges={
                isIOS ? ["left", "right"] : ["top", "left", "right", "bottom"]
            }
            className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
        >
            <StatusBar style={isDark ? "light" : "dark"} />
            <PlatformAdaptiveHeader
                title="Channel Info"
                backgroundColor="#F5F7FB"
            />

            <FlatList
                data={members}
                keyExtractor={(m) => m.id}
                ListHeaderComponent={header}
                showsVerticalScrollIndicator={false}
                renderItem={({ item, index }) => {
                    const memberRole = (item.role ?? "").toLowerCase();
                    const isPrivileged = isAdminLikeRole(memberRole);
                    const isSelf = meId === item.id;
                    const canRemoveMember =
                        canManageMembers && !isSelf && !isPrivileged;

                    return (
                        <RowMember
                            item={item}
                            isFirst={index === 0}
                            isLast={index === members.length - 1}
                            canRemove={canRemoveMember}
                            isRemoving={removingId === item.id}
                            onRemove={() => confirmRemove(item)}
                        />
                    );
                }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={colors.primary}
                    />
                }
                contentContainerStyle={{
                    paddingBottom: Math.max(insets.bottom, 24) + 12,
                }}
                ListEmptyComponent={
                    <View className="mx-4 mt-1 rounded-[24px] bg-white dark:bg-[#151D30] border border-gray-100 dark:border-[#243049] px-6 py-10 items-center">
                        <View className="h-11 w-11 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2949] items-center justify-center mb-2.5">
                            <UsersRound size={20} color={colors.primary} />
                        </View>
                        <Text className="text-[#111827] dark:text-slate-50 font-kumbhBold text-[15px]">
                            No members yet
                        </Text>
                        <Text className="text-[#6B7280] dark:text-slate-400 mt-1 text-center font-kumbh text-[13px]">
                            Added members will appear here.
                        </Text>
                    </View>
                }
            />
            <OptionSheet
                visible={isAddSheetVisible}
                onClose={() => setAddSheetVisible(false)}
                onSelect={handleAddMember}
                title="Add member to channel"
                options={addUserOptions}
            />
        </SafeAreaView>
    );
}
