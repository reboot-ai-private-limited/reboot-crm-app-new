import { IconName } from '@/components/ui/Icon';
import { Activity, isVisit, LeadPriority, LeadStatus, statusLabel, VISIT_PREFIX } from '@/lib/leads';
import { ColorName } from '@/theme';

export const STATUS_TONE: Record<LeadStatus, [ColorName, ColorName]> = {
  FRESH: ['primary', 'primarySoft'],
  CONTACTED: ['purple', 'purpleSoft'],
  NO_RESPONSE: ['warning', 'warningSoft'],
  MEETING: ['warning', 'warningSoft'],
  FOLLOW_UP: ['warning', 'warningSoft'],
  PROPOSAL: ['purple', 'purpleSoft'],
  DEAL_CLOSED: ['success', 'successSoft'],
  NOT_INTERESTED: ['slate', 'slateSoft'],
  INVALID: ['danger', 'dangerSoft'],
  DEAD: ['slate', 'slateSoft'],
};

export const PRIORITY_TONE: Record<LeadPriority, [ColorName, ColorName]> = {
  HOT: ['danger', 'dangerSoft'],
  WARM: ['warning', 'warningSoft'],
  COLD: ['slate', 'slateSoft'],
};

export const statusTone = (s?: string): [ColorName, ColorName] => (s && s in STATUS_TONE ? STATUS_TONE[s as LeadStatus] : ['slate', 'slateSoft']);

const EVENT: Record<string, { label: string; icon: IconName; tone: ColorName }> = {
  CREATED: { label: 'Lead created', icon: 'plus', tone: 'primary' },
  ASSIGNED: { label: 'Assigned', icon: 'user', tone: 'primary' },
  UNASSIGNED: { label: 'Moved to lead pool', icon: 'userx', tone: 'slate' },
  REASSIGNED: { label: 'Reassigned', icon: 'users', tone: 'primary' },
  NOTE_ADDED: { label: 'Note added', icon: 'edit', tone: 'purple' },
  FOLLOW_UP_SCHEDULED: { label: 'Follow-up scheduled', icon: 'clock', tone: 'warning' },
  MARKED_LOST: { label: 'Marked as lost', icon: 'x', tone: 'slate' },
  MARKED_INVALID: { label: 'Marked as invalid', icon: 'alert', tone: 'danger' },
  // An Admin moved the record on the web: the lead was a job seeker (→ Candidates), or came back from Candidates.
  MOVED_TO_CANDIDATES: { label: 'Moved to Candidates', icon: 'userx', tone: 'slate' },
  MOVED_FROM_CANDIDATES: { label: 'Moved back from Candidates', icon: 'user', tone: 'primary' },
  ARCHIVED: { label: 'Lead archived', icon: 'archive', tone: 'warning' },
  RESTORED: { label: 'Lead restored', icon: 'restore', tone: 'success' },
  STATUS_CHANGED: { label: 'Status changed', icon: 'refresh', tone: 'primary' },
  DETAILS_UPDATED: { label: 'Details updated', icon: 'edit', tone: 'slate' },
  PROPOSAL_GENERATED: { label: 'Proposal generated', icon: 'file', tone: 'purple' },
  PROPOSAL_EDITED: { label: 'Proposal edited', icon: 'file', tone: 'purple' },
  PROPOSAL_SENT: { label: 'Proposal sent', icon: 'send', tone: 'purple' },
  MEETING_SCHEDULED: { label: 'Meeting scheduled', icon: 'video', tone: 'warning' },
  MEETING_RESCHEDULED: { label: 'Meeting rescheduled', icon: 'clock', tone: 'warning' },
  MEETING_CANCELLED: { label: 'Meeting cancelled', icon: 'x', tone: 'slate' },
  MEETING_DONE: { label: 'Meeting completed', icon: 'check', tone: 'success' },
  MEETING_NOT_HAPPENED: { label: 'Meeting Not attend', icon: 'alert', tone: 'danger' },
};

export function eventMeta(type: string) {
  return EVENT[type] ?? { label: type.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), icon: 'check' as IconName, tone: 'slate' as ColorName };
}

/** Like eventMeta, but tells a logged visit apart from a plain note. */
export function activityMeta(a: Pick<Activity, 'eventType' | 'metadata'>) {
  if (isVisit(a)) return { label: 'Visit logged', icon: 'pin' as IconName, tone: 'success' as ColorName };
  return eventMeta(a.eventType);
}

const str = (v: unknown) => (typeof v === 'string' ? v : undefined);

/** One-line detail under the activity title, from its metadata. */
export function eventDetail(a: Activity): string | undefined {
  const m = a.metadata ?? {};
  switch (a.eventType) {
    case 'NOTE_ADDED':
      return isVisit(a) ? str(m.note)?.slice(VISIT_PREFIX.length) : str(m.note);
    case 'FOLLOW_UP_SCHEDULED': {
      const d = str(m.followUpDate) ? new Date(m.followUpDate as string) : null;
      const when = d && !isNaN(d.getTime()) ? d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
      return [when && `For ${when}`, str(m.note)].filter(Boolean).join(' · ') || undefined;
    }
    case 'MEETING_SCHEDULED':
    case 'MEETING_RESCHEDULED': {
      const d = str(m.startAt) ? new Date(m.startAt as string) : null;
      const when = d && !isNaN(d.getTime()) ? d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
      const dur = typeof m.durationMin === 'number' ? ` (${m.durationMin}m)` : '';
      return when ? `Scheduled for ${when}${dur}` : undefined;
    }
    case 'MEETING_CANCELLED':
    case 'MEETING_NOT_HAPPENED':
    case 'MEETING_DONE':
      return str(m.note);
    case 'STATUS_CHANGED': {
      const move = m.newStatus ? `${statusLabel(str(m.oldStatus)) || '—'} → ${statusLabel(str(m.newStatus))}` : '';
      const value = typeof m.dealValue === 'number' ? `₹${m.dealValue.toLocaleString('en-IN')}` : '';
      return [move, value, str(m.reason)].filter(Boolean).join(' · ') || undefined;
    }
    case 'MARKED_LOST':
    case 'MARKED_INVALID':
    case 'ARCHIVED':
      return str(m.reason);
    case 'DETAILS_UPDATED':
      return Array.isArray(m.updatedFields) ? `Changed: ${(m.updatedFields as string[]).join(', ')}` : undefined;
    default:
      return undefined;
  }
}

export function timeAgo(iso: string) {
  const d = new Date(iso);
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
