// Payable days and target achievements: the server's answers and the sums the web Team page does with them.
// No React Native imports here, so it can be run against the server on its own. The calls are in reporting.ts.

/** A row of GET /reporting/payable-days?month=YYYY-MM. */
export type PayableRow = {
  employeeId: string;
  fullName: string;
  role: string;
  mobile: string;
  status: string;
  half: number;
  absent: number;
  payable: number;
};

/** GET /reporting/achievements?financialYear=2026-2027. */
export type Achievements = {
  months: string[];
  employees: { employeeId: string; fullName: string }[];
  cells: { employeeId: string; month: string; target: number; achieved: number; collected: number }[];
};

/** Calendar days of "YYYY-MM". */
export const daysInMonth = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();

/** Loss of pay in days: each absent day, and half for each half day. */
export const lossOfPay = (row: PayableRow) => row.absent + row.half * 0.5;

/** The year in which the financial year (April to March) containing `date` began. */
export const startYearOf = (date: Date) => (date.getMonth() < 3 ? date.getFullYear() - 1 : date.getFullYear());

export type MonthTotals = { month: string; target: number; achieved: number; collected: number };

/** Target, achieved and collected for each month, for one employee or (no id) the whole team. */
export function monthTotals(data: Achievements, employeeId?: string): MonthTotals[] {
  return data.months.map((month) => {
    const cells = data.cells.filter((c) => c.month === month && (!employeeId || c.employeeId === employeeId));
    const sum = (key: 'target' | 'achieved' | 'collected') => cells.reduce((s, c) => s + c[key], 0);
    return { month, target: sum('target'), achieved: sum('achieved'), collected: sum('collected') };
  });
}

/** The fixed, colour-blind checked order the web uses. */
export const SHARE_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
const OTHERS_COLOR = '#9ca3af';

export type Share = { name: string; value: number; color: string };

/** Each person's part of what was achieved in a month. Colours go to the year's top seven, so a person keeps theirs. */
export function monthShares(data: Achievements, month: string): Share[] {
  const yearTotal = (id: string) => data.cells.filter((c) => c.employeeId === id).reduce((s, c) => s + c.achieved, 0);
  const ranked = data.employees.filter((e) => yearTotal(e.employeeId) > 0).sort((a, b) => yearTotal(b.employeeId) - yearTotal(a.employeeId));
  const achievedIn = (id: string) => data.cells.find((c) => c.employeeId === id && c.month === month)?.achieved ?? 0;
  const others = ranked.slice(SHARE_COLORS.length).reduce((s, e) => s + achievedIn(e.employeeId), 0);
  return [
    ...ranked.slice(0, SHARE_COLORS.length).map((e, i) => ({ name: e.fullName, value: achievedIn(e.employeeId), color: SHARE_COLORS[i] })),
    { name: 'Others', value: others, color: OTHERS_COLOR },
  ].filter((s) => s.value > 0);
}
