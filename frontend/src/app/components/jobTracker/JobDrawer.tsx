import { useState } from 'react';
import {
  Calendar,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Plus,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { JOB_STATUSES, JobApplication, JobStatus, WorkMode } from './types';

interface JobDrawerProps {
  job: JobApplication;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<JobApplication>, activityNote?: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export function JobDrawer({
  job,
  onClose,
  onUpdate,
  onDuplicate,
  onDelete,
}: JobDrawerProps) {
  const [newTag, setNewTag] = useState('');
  const [newNote, setNewNote] = useState('');

  const addTag = () => {
    const clean = newTag.trim();
    if (!clean || job.tags.includes(clean)) return;
    onUpdate(job.id, { tags: [...job.tags, clean] });
    setNewTag('');
  };

  const removeTag = (tag: string) => {
    onUpdate(job.id, { tags: job.tags.filter((t) => t !== tag) });
  };

  const addActivity = () => {
    const clean = newNote.trim();
    if (!clean) return;
    const today = new Date().toISOString().slice(0, 10);
    onUpdate(job.id, {
      activity: [{ id: `act-${Date.now()}`, date: today, note: clean }, ...job.activity],
    });
    setNewNote('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
      <div className="w-full max-w-lg h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-xl text-white font-bold text-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: job.brandColor }}
            >
              {job.company.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {job.role}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {job.company}
                </span>
                {job.url && (
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Posting <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdate(job.id, { starred: !job.starred })}
              title="Toggle star"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Star
                className={`w-4 h-4 ${
                  job.starred
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-400'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(job.id)}
              title="Duplicate"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onDelete(job.id);
                onClose();
              }}
              title="Delete job"
              className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          {/* Status selector */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
              Pipeline Stage
            </label>
            <div className="flex flex-wrap gap-1.5">
              {JOB_STATUSES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() =>
                    st.id !== job.status &&
                    onUpdate(job.id, { status: st.id }, `Moved to ${st.label}.`)
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    job.status === st.id
                      ? 'border-sky-500 bg-sky-500 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Core Details Grid */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-500 dark:text-slate-400 block mb-1">Company</label>
              <input
                type="text"
                value={job.company}
                onChange={(e) => onUpdate(job.id, { company: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 block mb-1">Role</label>
              <input
                type="text"
                value={job.role}
                onChange={(e) => onUpdate(job.id, { role: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                <MapPin className="w-3 h-3" /> Location
              </label>
              <input
                type="text"
                value={job.location}
                onChange={(e) => onUpdate(job.id, { location: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 block mb-1">Work Mode</label>
              <select
                value={job.workMode}
                onChange={(e) => onUpdate(job.id, { workMode: e.target.value as WorkMode })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              >
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 block mb-1">Salary / Comp</label>
              <input
                type="text"
                value={job.salary}
                placeholder="$150k – $190k"
                onChange={(e) => onUpdate(job.id, { salary: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 block mb-1">
                Match Score: <strong>{job.matchScore}%</strong>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={job.matchScore}
                onChange={(e) => onUpdate(job.id, { matchScore: Number(e.target.value) })}
                className="w-full accent-sky-500 mt-1.5"
              />
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                <Calendar className="w-3 h-3" /> Date Applied
              </label>
              <input
                type="date"
                value={job.appliedDate}
                onChange={(e) => onUpdate(job.id, { appliedDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                <Calendar className="w-3 h-3" /> Follow-up Reminder
              </label>
              <input
                type="date"
                value={job.followUpDate}
                onChange={(e) => onUpdate(job.id, { followUpDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div className="col-span-2">
              <label className="text-slate-500 dark:text-slate-400 block mb-1">Job Posting URL</label>
              <input
                type="url"
                value={job.url}
                placeholder="https://..."
                onChange={(e) => onUpdate(job.id, { url: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                <User className="w-3 h-3" /> Recruiter / Contact
              </label>
              <input
                type="text"
                value={job.contactName}
                placeholder="Name"
                onChange={(e) => onUpdate(job.id, { contactName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                <Mail className="w-3 h-3" /> Contact Email
              </label>
              <input
                type="email"
                value={job.contactEmail}
                placeholder="name@company.com"
                onChange={(e) => onUpdate(job.id, { contactEmail: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
              Skills &amp; Tags
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {job.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-xs"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Add skill tag..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={addTag}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
              Notes
            </label>
            <textarea
              rows={3}
              value={job.notes}
              onChange={(e) => onUpdate(job.id, { notes: e.target.value })}
              placeholder="Interview prep, key requirements, referrals..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white resize-none"
            />
          </div>

          {/* Activity Timeline */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
              Activity Log
            </label>
            <div className="flex gap-1.5 mb-3">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addActivity();
                  }
                }}
                placeholder="Log an update (e.g., sent thank-you email)..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={addActivity}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer"
              >
                Log
              </button>
            </div>
            <div className="space-y-2 border-l-2 border-slate-200 dark:border-slate-700 pl-3 ml-1">
              {job.activity.map((act) => (
                <div key={act.id} className="text-xs">
                  <div className="text-[10.5px] font-mono text-slate-400">{act.date}</div>
                  <div className="text-slate-700 dark:text-slate-300">{act.note}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
