// Date-only columns come back from Dataverse as midnight UTC ("2026-04-20T00:00:00Z").
// Read those as that calendar day, so US time zones don't show the day before.
export function parseDate(dateString: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z)?$/.exec(dateString);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(dateString);
}

export function formatDate(dateString: string): string {
  const date = parseDate(dateString);
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

const COMPLETE_STATUS = 468510005;

// Overdue means the date is before today and the task isn't complete
export function isOverdue(dateString?: string | null, status?: number | null): boolean {
  if (!dateString || status === COMPLETE_STATUS) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parseDate(dateString) < today;
}
