// Official Stokita Timezone: Asia/Jakarta (WIB, UTC+7)
// Per PRD v3 Section 6.1: All daysToExpiry, releaseAt, and endsAt calculations MUST use Asia/Jakarta.

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function getNowWib(now: Date = new Date()): Date {
  return new Date(now.getTime() + WIB_OFFSET_MS);
}

export function getWibDateParts(date: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour === "24" ? "0" : map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
    dateStr: `${map.year}-${map.month}-${map.day}`,
  };
}

/**
 * Create a UTC Date representing a specific wall-clock time in Asia/Jakarta (WIB, UTC+7).
 */
export function makeWibDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0
): Date {
  // UTC timestamp = WIB wall clock - 7 hours
  return new Date(Date.UTC(year, month - 1, day, hour - 7, minute, second, 0));
}

/**
 * Compute integer daysToExpiry in Asia/Jakarta calendar days.
 */
export function computeDaysToExpiryWib(expiryDate: Date, now: Date = new Date()): number {
  const nowParts = getWibDateParts(now);
  const expParts = getWibDateParts(expiryDate);
  const startNow = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day);
  const startExp = Date.UTC(expParts.year, expParts.month - 1, expParts.day);
  return Math.round((startExp - startNow) / (24 * 60 * 60 * 1000));
}

/**
 * Compute next war session releaseAt (16:00 WIB) and endsAt (21:00 WIB) in Asia/Jakarta.
 */
export function getNextWarWindowWib(now: Date = new Date(), warHour = 16, warEndHour = 21) {
  const parts = getWibDateParts(now);
  let releaseAt = makeWibDate(parts.year, parts.month, parts.day, warHour, 0, 0);
  let endsAt = makeWibDate(parts.year, parts.month, parts.day, warEndHour, 0, 0);

  // If today's war window has already ended, schedule for tomorrow 16:00 WIB
  if (now.getTime() >= endsAt.getTime()) {
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const tParts = getWibDateParts(tomorrow);
    releaseAt = makeWibDate(tParts.year, tParts.month, tParts.day, warHour, 0, 0);
    endsAt = makeWibDate(tParts.year, tParts.month, tParts.day, warEndHour, 0, 0);
  }

  return { releaseAt, endsAt };
}

export function formatWibDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d) + " WIB"
  );
}

export function formatWibDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
