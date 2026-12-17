import type { ChannelLink } from "@/redux/channelLinks/channelLinks.types";
import type { ChannelNote } from "@/redux/channelNotes/channelNotes.types";
import type { ChannelResource } from "@/redux/channels/resources.types";
import {
    formatTaskDueDate,
    isTaskOverdue,
    normalizeDueDate,
} from "@/utils/taskDueDate";

export type ChannelMemberItem = {
    id: string;
    username: string;
    avatar?: string | null;
    role?: string | null;
    channelType?: string | null;
};

export type TaskPriorityItem = {
    id: string;
    title: string;
    status: string;
    dueDate: number;
    dueLabel: string;
    overdue: boolean;
};

export type ChannelTaskSummary = {
    total: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    canceled: number;
    completionRate: number;
    withDueDate: number;
    overdue: number;
    dueSoon: number;
    priorityTasks: TaskPriorityItem[];
};

export type ResourceCategoryCounts = {
    document: number;
    image: number;
    audio: number;
    video: number;
    other: number;
};

export type RecentChannelResource = {
    id: string;
    name: string;
    category: keyof ResourceCategoryCounts;
    description?: string | null;
    dateLabel: string;
};

export type ChannelResourceSummary = {
    totalFiles: number;
    linksCount: number;
    notesCount: number;
    totalAssets: number;
    categories: ResourceCategoryCounts;
    recentResources: RecentChannelResource[];
};

export function initialsFromName(value?: string | null) {
    const s = String(value ?? "").trim();
    if (!s) return "??";
    const [a, b] = s.split(/\s+/);
    return ((a?.[0] ?? "") + (b?.[0] ?? "")).toUpperCase() || "?";
}

export function formatMemberRole(role?: string | null) {
    const value = String(role || "member").trim();
    if (!value) return "Member";
    return value
        .split(/[-_\s]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
}

export function detectResourceCategory(
    resource: ChannelResource,
): keyof ResourceCategoryCounts {
    const explicit = String(resource.category ?? "").toLowerCase();
    if (
        explicit === "document" ||
        explicit === "image" ||
        explicit === "audio" ||
        explicit === "video"
    ) {
        return explicit;
    }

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
    if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv)$/.test(name + url)) {
        return "document";
    }
    return "other";
}

export function normalizeChannelMembers(
    channel: any,
    me: any,
): ChannelMemberItem[] {
    if (!channel) return [];

    const rawMembers = Array.isArray(channel?.members) ? channel.members : [];

    const normalizeMember = (m: any): ChannelMemberItem | null => {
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
        const deduped = new Map<string, ChannelMemberItem>();
        rawMembers.forEach((member: any) => {
            const normalized = normalizeMember(member);
            if (normalized && !deduped.has(normalized.id)) {
                deduped.set(normalized.id, normalized);
            }
        });
        return Array.from(deduped.values());
    }

    const byId = new Map<string, ChannelMemberItem>();
    const cb = channel.createdBy;
    if (cb) {
        const id = String(typeof cb === "string" ? cb : (cb?._id ?? ""));
        if (id) {
            byId.set(id, {
                id,
                username:
                    (typeof cb === "string"
                        ? "Owner"
                        : cb?.username || cb?.name || cb?.email || "Owner") +
                    " (Owner)",
                avatar: cb?.profilePicture ?? null,
                role: "owner",
            });
        }
    }

    const resArr: any[] = Array.isArray(channel?.resources)
        ? channel.resources
        : [];
    for (const r of resArr) {
        const uid = r?.addedBy ? String(r.addedBy) : "";
        if (!uid || byId.has(uid)) continue;
        byId.set(uid, {
            id: uid,
            username: "Admin",
            avatar: null,
            role: "admin",
        });
    }

    if (me?._id && !byId.has(String(me._id))) {
        byId.set(String(me._id), {
            id: String(me._id),
            username: me?.fullname || me?.username || me?.email || "You",
            avatar: me?.profilePicture ?? null,
            role: "you",
        });
    }

    return Array.from(byId.values());
}

export function buildChannelTaskSummary(rawTasks: any[]): ChannelTaskSummary {
    const tasks = Array.isArray(rawTasks) ? rawTasks : [];
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    let completed = 0;
    let inProgress = 0;
    let notStarted = 0;
    let canceled = 0;
    let withDueDate = 0;
    let overdue = 0;
    let dueSoon = 0;
    const priorityCandidates: TaskPriorityItem[] = [];

    for (const t of tasks) {
        const status = String(t?.status ?? "not-started")
            .trim()
            .toLowerCase()
            .replace(/_/g, "-");
        if (status === "completed" || status === "done") completed += 1;
        else if (status === "in-progress") inProgress += 1;
        else if (status === "canceled" || status === "cancelled") canceled += 1;
        else notStarted += 1;

        const dueMs = normalizeDueDate(t?.dueDate);
        if (dueMs !== null) {
            withDueDate += 1;
            const taskOverdue = isTaskOverdue(dueMs, status);
            if (taskOverdue) {
                overdue += 1;
            } else if (
                status !== "completed" &&
                status !== "canceled" &&
                dueMs >= now &&
                dueMs <= now + sevenDaysMs
            ) {
                dueSoon += 1;
            }

            if (status !== "completed" && status !== "canceled") {
                priorityCandidates.push({
                    id: String(t?._id ?? t?.id ?? Math.random()),
                    title: String(t?.name ?? t?.title ?? "Untitled task"),
                    status,
                    dueDate: dueMs,
                    dueLabel: formatTaskDueDate(dueMs),
                    overdue: taskOverdue,
                });
            }
        }
    }

    priorityCandidates.sort((a, b) => {
        if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
        return a.dueDate - b.dueDate;
    });

    const total = tasks.length;
    const activeTotal = Math.max(total - canceled, 0);
    const completionRate =
        activeTotal > 0
            ? Math.round((completed / activeTotal) * 100)
            : total > 0
              ? 100
              : 0;

    return {
        total,
        completed,
        inProgress,
        notStarted,
        canceled,
        completionRate,
        withDueDate,
        overdue,
        dueSoon,
        priorityTasks: priorityCandidates.slice(0, 3),
    };
}

export function buildChannelResourceSummary(
    rawResources: ChannelResource[],
    rawLinks: ChannelLink[],
    rawNotes: ChannelNote[],
): ChannelResourceSummary {
    const resources = Array.isArray(rawResources) ? rawResources : [];
    const links = Array.isArray(rawLinks) ? rawLinks : [];
    const notes = Array.isArray(rawNotes) ? rawNotes : [];

    const categories: ResourceCategoryCounts = {
        document: 0,
        image: 0,
        audio: 0,
        video: 0,
        other: 0,
    };

    const withTime = resources.map((res: any, idx) => {
        const category = detectResourceCategory(res);
        categories[category] += 1;
        const ts = res?.createdAt
            ? new Date(res.createdAt).getTime()
            : res?.uploadedAt
              ? new Date(res.uploadedAt).getTime()
              : 0;
        const date = ts > 0 && Number.isFinite(ts) ? new Date(ts) : null;
        return {
            id: String(res?._id ?? `${res?.name ?? "resource"}-${idx}`),
            name: String(res?.name || "Untitled Resource"),
            category,
            description: res?.description ?? null,
            dateLabel: date
                ? date.toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                  })
                : "Uploaded",
            ts: Number.isFinite(ts) ? ts : 0,
        };
    });

    withTime.sort((a, b) => b.ts - a.ts);

    return {
        totalFiles: resources.length,
        linksCount: links.length,
        notesCount: notes.length,
        totalAssets: resources.length + links.length + notes.length,
        categories,
        recentResources: withTime.slice(0, 3).map(({ ts: _ts, ...rest }) => rest),
    };
}

