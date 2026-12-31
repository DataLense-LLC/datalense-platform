import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import {
  Briefcase,
  Download,
  ExternalLink,
  Kanban,
  MapPin,
  Plus,
  Search,
  Star,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';
import { JobDrawer } from './JobDrawer';
import { BRAND_COLORS, SAMPLE_JOBS } from './sampleJobs';
import { getStatusMeta, JOB_STATUSES, JobApplication, JobStatus, WorkMode } from './types';

const STORAGE_KEY = 'datalense_job_tracker';

function loadJobs(): JobApplication[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SAMPLE_JOBS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as JobApplication[]) : SAMPLE_JOBS;
  } catch {
    return SAMPLE_JOBS;
  }
}

export function JobTrackerPage() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<JobApplication[]>(loadJobs);
  const [view, setView] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'All' | WorkMode>('All');
  const [starredOnly, setStarredOnly] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<JobStatus | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  // Add job modal state
  const [form, setForm] = useState({
    company: '',
    role: '',
    location: '',
    workMode: 'Remote' as WorkMode,
    salary: '',
    status: 'saved' as JobStatus,
    url: '',
    tags: '',
    notes: '',
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
    } catch {
      // Ignore storage errors
    }
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (starredOnly && !job.starred) return false;
      if (modeFilter !== 'All' && job.workMode !== modeFilter) return false;
      if (!q) return true;
      return (
        job.company.toLowerCase().includes(q) ||
        job.role.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [jobs, search, modeFilter, starredOnly]);

  const stats = useMemo(() => {
    const saved = jobs.filter((j) => j.status === 'saved').length;
    const applied = jobs.filter((j) => j.status !== 'saved').length;
    const interviewing = jobs.filter(
      (j) => j.status === 'screen' || j.status === 'interview'
    ).length;
    const offers = jobs.filter((j) => j.status === 'offer').length;
    const responded = jobs.filter(
      (j) => j.status === 'screen' || j.status === 'interview' || j.status === 'offer'
    ).length;
    const responseRate = applied > 0 ? Math.round((responded / applied) * 100) : 0;
    return { saved, applied, interviewing, offers, responseRate };
  }, [jobs]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? null;

  const updateJob = (
    id: string,
    patch: Partial<JobApplication>,
    activityNote?: string
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    setJobs((prev) =>
      prev.map((j) => {
        if (j.id !== id) return j;
        const nextActivity = activityNote
          ? [{ id: `act-${Date.now()}`, date: today, note: activityNote }, ...j.activity]
          : patch.activity ?? j.activity;
        const nextAppliedDate =
          patch.status === 'applied' && !j.appliedDate ? today : patch.appliedDate ?? j.appliedDate;
        return {
          ...j,
          ...patch,
          appliedDate: nextAppliedDate,
          activity: nextActivity,
        };
      })
    );
  };

  const duplicateJob = (id: string) => {
    const orig = jobs.find((j) => j.id === id);
    if (!orig) return;
    const copy: JobApplication = {
      ...orig,
      id: `job-${Date.now()}`,
      role: `${orig.role} (Copy)`,
      tags: [...orig.tags],
      activity: [
        {
          id: `act-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          note: 'Duplicated entry.',
        },
      ],
    };
    setJobs((prev) => [copy, ...prev]);
    setSelectedJobId(copy.id);
  };

  const deleteJob = (id: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
    if (selectedJobId === id) setSelectedJobId(null);
  };

  const handleAddJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company.trim() || !form.role.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const created: JobApplication = {
      id: `job-${Date.now()}`,
      company: form.company.trim(),
      role: form.role.trim(),
      location: form.location.trim() || 'Remote',
      workMode: form.workMode,
      salary: form.salary.trim(),
      status: form.status,
      url: form.url.trim(),
      appliedDate: form.status === 'saved' ? '' : today,
      followUpDate: '',
      matchScore: 84,
      starred: false,
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      contactName: '',
      contactEmail: '',
      notes: form.notes.trim(),
      brandColor: BRAND_COLORS[jobs.length % BRAND_COLORS.length],
      activity: [
        {
          id: `act-${Date.now()}`,
          date: today,
          note: `Added to ${getStatusMeta(form.status).label}.`,
        },
      ],
    };
    setJobs((prev) => [created, ...prev]);
    setForm({
      company: '',
      role: '',
      location: '',
      workMode: 'Remote',
      salary: '',
      status: 'saved',
      url: '',
      tags: '',
      notes: '',
    });
    setAddOpen(false);
  };

  const exportCsv = () => {
    const header = [
      'Company',
      'Role',
      'Status',
      'Location',
      'Work Mode',
      'Salary',
      'Match %',
      'Date Applied',
      'URL',
      'Tags',
      'Notes',
    ];
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = jobs.map((j) =>
      [
        j.company,
        j.role,
        getStatusMeta(j.status).label,
        j.location,
        j.workMode,
        j.salary,
        j.matchScore,
        j.appliedDate,
        j.url,
        j.tags.join('; '),
        j.notes,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'job-applications.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDropOnColumn = (status: JobStatus) => {
    setDragOverCol(null);
    if (!draggedId) return;
    const job = jobs.find((j) => j.id === draggedId);
    if (job && job.status !== status) {
      updateJob(draggedId, { status }, `Moved to ${getStatusMeta(status).label}.`);
    }
    setDraggedId(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="min-h-screen bg-[#f6f9fc] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200"
    >
      {/* Clean Simplify-inspired Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-5 h-15 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2 hover:opacity-85 cursor-pointer"
            >
              <img src={`${import.meta.env.BASE_URL}logo-512.png`} alt="DataLense" className="w-7 h-7 rounded" />
              <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
                Job Tracker
              </span>
            </button>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              <Briefcase className="w-3 h-3" /> {jobs.length} roles
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0ea5e9] hover:bg-[#0284c7] text-white text-xs font-semibold shadow-sm cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" /> Add Job
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-5 py-5 flex flex-col gap-4">
        {/* Pipeline KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Saved', value: stats.saved, color: 'text-slate-700 dark:text-slate-200' },
            { label: 'Applied', value: stats.applied, color: 'text-sky-600 dark:text-sky-400' },
            { label: 'Interviewing', value: stats.interviewing, color: 'text-amber-600 dark:text-amber-400' },
            { label: 'Offers', value: stats.offers, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Response Rate', value: `${stats.responseRate}%`, color: 'text-indigo-600 dark:text-indigo-400' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {stat.label}
              </div>
              <div className={`text-2xl font-bold mt-0.5 tabular-nums ${stat.color}`}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Search, Filter & View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company, role, location, or skill..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-sky-500"
              />
            </div>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'All' | WorkMode)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="All">All Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>

            <button
              type="button"
              onClick={() => setStarredOnly((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                starredOnly
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${starredOnly ? 'fill-amber-400 text-amber-400' : ''}`} />
              Starred
            </button>
          </div>

          <div className="flex items-center gap-2">
            {jobs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Clear all tracked jobs?')) {
                    setJobs([]);
                    setSelectedJobId(null);
                  }
                }}
                className="text-xs text-slate-400 hover:text-rose-500 px-2 py-1 cursor-pointer"
              >
                Clear All
              </button>
            )}
            <div className="flex items-center bg-slate-200/70 dark:bg-slate-800 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setView('board')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  view === 'board'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" /> Board
              </button>
              <button
                type="button"
                onClick={() => setView('table')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  view === 'table'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" /> Table
              </button>
            </div>
          </div>
        </div>

        {/* KANBAN BOARD VIEW */}
        {view === 'board' ? (
          <div className="flex gap-3.5 overflow-x-auto pb-4 items-start">
            {JOB_STATUSES.map((col) => {
              const colJobs = filteredJobs.filter((j) => j.status === col.id);
              const isDragTarget = dragOverCol === col.id;
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(col.id);
                  }}
                  onDragLeave={() => setDragOverCol((curr) => (curr === col.id ? null : curr))}
                  onDrop={() => handleDropOnColumn(col.id)}
                  className={`w-[272px] shrink-0 rounded-xl border bg-slate-100/70 dark:bg-slate-900/60 p-2.5 transition-colors ${
                    isDragTarget
                      ? 'border-sky-500 ring-2 ring-sky-400/30 bg-sky-50/70 dark:bg-sky-950/30'
                      : col.columnTint
                  }`}
                >
                  <div className="flex items-center justify-between px-1.5 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: col.dotColor }}
                      />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {col.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      {colJobs.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 min-h-[120px]">
                    {colJobs.map((job) => (
                      <article
                        key={job.id}
                        draggable
                        onDragStart={() => setDraggedId(job.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverCol(null);
                        }}
                        onClick={() => setSelectedJobId(job.id)}
                        className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:border-sky-400/80 hover:shadow-md transition-all cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-8 h-8 rounded-lg text-white font-bold text-sm flex items-center justify-center shrink-0"
                              style={{ backgroundColor: job.brandColor }}
                            >
                              {job.company.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {job.company}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {job.workMode}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateJob(job.id, { starred: !job.starred });
                            }}
                            className="p-0.5 cursor-pointer"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                job.starred
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                              }`}
                            />
                          </button>
                        </div>

                        <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 mt-2.5 leading-snug">
                          {job.role}
                        </h3>

                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{job.location}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                            {job.salary || 'Salary unlisted'}
                          </span>
                          <span
                            className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                              job.matchScore >= 90
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                            }`}
                          >
                            {job.matchScore}% match
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* TABLE VIEW */
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Company &amp; Role</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Location</th>
                    <th className="py-3 px-3">Salary</th>
                    <th className="py-3 px-3">Match</th>
                    <th className="py-3 px-3">Applied</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredJobs.map((job) => {
                    const meta = getStatusMeta(job.status);
                    return (
                      <tr
                        key={job.id}
                        onClick={() => setSelectedJobId(job.id)}
                        className="hover:bg-sky-50/40 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-7 h-7 rounded-md text-white font-bold text-xs flex items-center justify-center shrink-0"
                              style={{ backgroundColor: job.brandColor }}
                            >
                              {job.company.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {job.role}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {job.company}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={job.status}
                            onChange={(e) =>
                              updateJob(
                                job.id,
                                { status: e.target.value as JobStatus },
                                `Moved to ${getStatusMeta(e.target.value as JobStatus).label}.`
                              )
                            }
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border-0 cursor-pointer ${meta.badgeClass}`}
                          >
                            {JOB_STATUSES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                          {job.location}
                          <span className="ml-1.5 text-[10px] text-slate-400">
                            ({job.workMode})
                          </span>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-200">
                          {job.salary || '—'}
                        </td>
                        <td className="py-3 px-3 font-bold text-sky-600 dark:text-sky-400">
                          {job.matchScore}%
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                          {job.appliedDate || '—'}
                        </td>
                        <td
                          className="py-3 px-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            {job.url && (
                              <a
                                href={job.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-sky-500"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteJob(job.id)}
                              className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredJobs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No matching applications. Try adjusting your search or add a new job.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Slide-over Detail Drawer */}
      {selectedJob && (
        <JobDrawer
          job={selectedJob}
          onClose={() => setSelectedJobId(null)}
          onUpdate={updateJob}
          onDuplicate={duplicateJob}
          onDelete={deleteJob}
        />
      )}

      {/* Add Job Modal */}
      {addOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add job application"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
        >
          <form
            onSubmit={handleAddJob}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Track New Job
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Company *</label>
                  <input
                    required
                    type="text"
                    value={form.company}
                    onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                    placeholder="e.g. Stripe"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Role *</label>
                  <input
                    required
                    type="text"
                    value={form.role}
                    onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                    placeholder="e.g. Software Engineer"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as JobStatus }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                  >
                    {JOB_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Work Mode</label>
                  <select
                    value={form.workMode}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, workMode: e.target.value as WorkMode }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="On-site">On-site</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Location</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                    placeholder="Remote / City, ST"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Salary Range</label>
                  <input
                    type="text"
                    value={form.salary}
                    onChange={(e) => setForm((f) => ({ ...f, salary: e.target.value }))}
                    placeholder="$140k – $180k"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-500 dark:text-slate-400 block mb-1">Job URL</label>
                <input
                  type="url"
                  value={form.url}
                  onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                  placeholder="https://company.com/careers/..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-slate-500 dark:text-slate-400 block mb-1">
                  Skills / Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.tags}
                  onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
                  placeholder="React, TypeScript, Remote"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-slate-500 dark:text-slate-400 block mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Referral details, key deadlines..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white resize-none"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0ea5e9] hover:bg-[#0284c7] text-xs font-semibold text-white cursor-pointer"
              >
                Save Job
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
