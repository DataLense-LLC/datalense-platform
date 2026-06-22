export type JobStatus =
  | 'saved'
  | 'applied'
  | 'screen'
  | 'interview'
  | 'offer'
  | 'rejected';

export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';

export interface ActivityEntry {
  id: string;
  date: string;
  note: string;
}

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  workMode: WorkMode;
  salary: string;
  status: JobStatus;
  url: string;
  appliedDate: string;
  followUpDate: string;
  matchScore: number; // 0-100
  starred: boolean;
  tags: string[];
  contactName: string;
  contactEmail: string;
  notes: string;
  brandColor: string;
  activity: ActivityEntry[];
}

export const JOB_STATUSES: {
  id: JobStatus;
  label: string;
  badgeClass: string;
  dotColor: string;
  columnTint: string;
}[] = [
  {
    id: 'saved',
    label: 'Saved',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    dotColor: '#64748b',
    columnTint: 'border-slate-200 dark:border-slate-800',
  },
  {
    id: 'applied',
    label: 'Applied',
    badgeClass: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    dotColor: '#0284c7',
    columnTint: 'border-sky-200/70 dark:border-sky-900/60',
  },
  {
    id: 'screen',
    label: 'Recruiter Screen',
    badgeClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    dotColor: '#6366f1',
    columnTint: 'border-indigo-200/70 dark:border-indigo-900/60',
  },
  {
    id: 'interview',
    label: 'Interview',
    badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    dotColor: '#d97706',
    columnTint: 'border-amber-200/70 dark:border-amber-900/60',
  },
  {
    id: 'offer',
    label: 'Offer',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    dotColor: '#10b981',
    columnTint: 'border-emerald-200/70 dark:border-emerald-900/60',
  },
  {
    id: 'rejected',
    label: 'Archived',
    badgeClass: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    dotColor: '#e11d48',
    columnTint: 'border-rose-200/70 dark:border-rose-900/60',
  },
];

export function getStatusMeta(status: JobStatus) {
  return JOB_STATUSES.find((s) => s.id === status) ?? JOB_STATUSES[0];
}
