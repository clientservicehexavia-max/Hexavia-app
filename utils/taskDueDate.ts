const DONE_STATUSES = new Set([
    "completed",
    "done",
    "finished",
    "resolved",
    "canceled",
    "cancelled",
]);

export function normalizeDueDate(
    value?: string | number | Date | null,
): number | null {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value === "number") {
        return Number.isFinite(value) ? value : null;
    }
    const ms =
        value instanceof Date ? value.getTime() : Date.parse(String(value));
    return Number.isFinite(ms) ? ms : null;
}

export function toDueDateInput(
    value?: string | number | Date | null,
): string {
    const ms = normalizeDueDate(value);
    if (ms === null) return "";
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function dueDateInputFromDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function dueDatePickerDate(
    value?: string | number | Date | null,
): Date {
    const ymd = toDueDateInput(value);
    const parsed = ymd ? new Date(`${ymd}T12:00:00`) : new Date();
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function formatTaskDueDate(
    value?: string | number | Date | null,
): string {
    const ymd = toDueDateInput(value);
    if (!ymd) return "";
    const date = new Date(`${ymd}T12:00:00`);
    if (Number.isNaN(date.getTime())) return "";
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        ...(sameYear ? {} : { year: "numeric" }),
    });
}

export function isTaskOverdue(
    dueDate?: string | number | Date | null,
    status?: string | null,
): boolean {
    const ms = normalizeDueDate(dueDate);
    if (ms === null) return false;
    const normalizedStatus = String(status ?? "")
        .trim()
        .toLowerCase()
        .replace(/_/g, "-");
    if (DONE_STATUSES.has(normalizedStatus)) return false;
    return ms < Date.now();
}

