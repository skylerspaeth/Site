// A post's trip months as text, e.g. "Jun 2025", "Jun – Jul 2025" or "Dec 2025 – Jan 2026".
export function formatTrip([first, last]: readonly [Date, Date]) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).formatRange(first, last);
}
