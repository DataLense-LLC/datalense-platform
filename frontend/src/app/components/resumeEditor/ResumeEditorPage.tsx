import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router';
import {
  Download,
  FileText,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { HARVARD_SAMPLE_RESUME } from './harvardTemplate';
import {
  buildHarvardResumeHtml,
  downloadResumeDocx,
  downloadResumePdf,
} from './resumeExporters';
import type {
  EducationEntry,
  ExperienceEntry,
  HarvardResumeData,
  SkillGroup,
} from './types';

const STORAGE_KEY = 'datalense_harvard_resume';

type EditorTab = 'contact' | 'education' | 'experience' | 'projects' | 'skills' | 'layout';

function loadInitialResume(): HarvardResumeData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return HARVARD_SAMPLE_RESUME;
    const parsed = JSON.parse(raw) as HarvardResumeData;
    if (parsed && typeof parsed.fullName === 'string' && parsed.style) {
      return parsed;
    }
  } catch {
    // ignore storage parse error
  }
  return HARVARD_SAMPLE_RESUME;
}

export function ResumeEditorPage() {
  const navigate = useNavigate();
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null);
  const [data, setData] = useState<HarvardResumeData>(loadInitialResume);
  const [activeTab, setActiveTab] = useState<EditorTab>('contact');
  const [isExporting, setIsExporting] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data]);

  const previewHtml = useMemo(() => buildHarvardResumeHtml(data), [data]);

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => {
      setStatusNote((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handlePrintVectorPdf = () => {
    const win = previewFrameRef.current?.contentWindow;
    if (!win) return;
    win.focus();
    win.print();
  };

  const handleDownloadPdf = async () => {
    setIsExporting(true);
    try {
      await downloadResumePdf(data);
      flashNote('Downloaded PDF');
    } catch {
      flashNote('PDF export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadDocx = async () => {
    setIsExporting(true);
    try {
      await downloadResumeDocx(data);
      flashNote('Downloaded DOCX');
    } catch {
      flashNote('DOCX export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const updateEducation = (id: string, patch: Partial<EducationEntry>) => {
    setData((prev) => ({
      ...prev,
      education: prev.education.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const updateListEntry = (
    listKey: 'experience' | 'projects',
    id: string,
    patch: Partial<ExperienceEntry>
  ) => {
    setData((prev) => ({
      ...prev,
      [listKey]: prev[listKey].map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const updateSkill = (id: string, patch: Partial<SkillGroup>) => {
    setData((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const tabs: Array<{ id: EditorTab; label: string }> = [
    { id: 'contact', label: 'Contact' },
    { id: 'education', label: 'Education' },
    { id: 'experience', label: 'Experience' },
    { id: 'projects', label: 'Projects' },
    { id: 'skills', label: 'Skills' },
    { id: 'layout', label: 'Layout' },
  ];

  return (
    <div className="h-screen w-full flex flex-col bg-[#F1F5F9] overflow-hidden text-[#1F2937]">
      {/* Harvard Crimson-accented Header */}
      <header className="h-[48px] bg-[#1F242D] text-white px-4 flex items-center justify-between gap-4 flex-shrink-0 select-none">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <img
              src={`${import.meta.env.BASE_URL}logo-512.png`}
              alt="DataLense"
              className="w-6 h-6 object-contain brightness-125"
            />
            <span className="text-[15px] font-semibold">DataLense</span>
          </button>
          <span className="text-[10.5px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-[#A51C30] text-white inline-flex items-center gap-1 flex-shrink-0">
            <FileText className="w-3 h-3" />
            Harvard Resume
          </span>
          {statusNote && (
            <span className="text-[11.5px] text-emerald-300 hidden md:inline">
              {statusNote}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              setData(HARVARD_SAMPLE_RESUME);
              flashNote('Reset to Harvard sample');
            }}
            title="Reset to Harvard example"
            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-[12px] rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={handlePrintVectorPdf}
            title="Print or save ATS-readable vector PDF"
            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-[12px] font-medium rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Print / ATS PDF</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleDownloadDocx()}
            className="px-2.5 py-1 bg-white/15 hover:bg-white/25 disabled:opacity-50 text-[12px] font-medium rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.docx</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleDownloadPdf()}
            className="px-3 py-1 bg-[#A51C30] hover:bg-[#8C1627] disabled:opacity-60 text-white text-[12px] font-semibold rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>PDF</span>
          </button>
        </div>
      </header>

      {/* Split Editor + Live Paper Preview */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Editor Panel */}
        <motion.aside
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full lg:w-[440px] flex-shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-[#CBD5E1] flex flex-col min-h-0"
        >
          {/* Section Tabs */}
          <div className="flex border-b border-[#E2E8F0] overflow-x-auto bg-[#FAFAFA] flex-shrink-0">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2.5 text-[12px] font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[#A51C30] text-[#A51C30] bg-white'
                    : 'border-transparent text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Active Editor Form */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {activeTab === 'contact' && (
              <div className="space-y-3.5">
                <h2 className="text-[14px] font-bold text-[#111827]">
                  Header &amp; Contact Information
                </h2>
                <div>
                  <label className="block text-[11.5px] font-medium text-[#475569] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={data.fullName}
                    onChange={(e) => setData({ ...data, fullName: e.target.value })}
                    className="w-full px-3 py-1.5 text-[13px] border border-[#CBD5E1] rounded-[5px] focus:outline-none focus:border-[#A51C30]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-[#475569] mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={data.location}
                    onChange={(e) => setData({ ...data, location: e.target.value })}
                    className="w-full px-3 py-1.5 text-[13px] border border-[#CBD5E1] rounded-[5px] focus:outline-none focus:border-[#A51C30]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#475569] mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={data.phone}
                      onChange={(e) => setData({ ...data, phone: e.target.value })}
                      className="w-full px-3 py-1.5 text-[13px] border border-[#CBD5E1] rounded-[5px] focus:outline-none focus:border-[#A51C30]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#475569] mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={data.email}
                      onChange={(e) => setData({ ...data, email: e.target.value })}
                      className="w-full px-3 py-1.5 text-[13px] border border-[#CBD5E1] rounded-[5px] focus:outline-none focus:border-[#A51C30]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-[#475569] mb-1">
                    Links (LinkedIn, GitHub, Portfolio)
                  </label>
                  <input
                    type="text"
                    value={data.links}
                    onChange={(e) => setData({ ...data, links: e.target.value })}
                    className="w-full px-3 py-1.5 text-[13px] border border-[#CBD5E1] rounded-[5px] focus:outline-none focus:border-[#A51C30]"
                  />
                </div>
              </div>
            )}

            {activeTab === 'education' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[14px] font-bold text-[#111827]">Education</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        education: [
                          ...prev.education,
                          {
                            id: `edu-${Date.now()}`,
                            institution: 'University Name',
                            location: 'City, ST',
                            degree: 'Degree, Concentration',
                            date: 'Month Year',
                            details: ['GPA: 3.90 / 4.00'],
                          },
                        ],
                      }))
                    }
                    className="px-2.5 py-1 text-[11.5px] font-semibold text-[#A51C30] bg-[#FDF2F4] hover:bg-[#FCE4E8] rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                {data.education.map((edu) => (
                  <div
                    key={edu.id}
                    className="p-3.5 rounded-[6px] border border-[#E2E8F0] bg-[#FAFAFC] space-y-2.5"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <input
                        type="text"
                        value={edu.institution}
                        onChange={(e) =>
                          updateEducation(edu.id, { institution: e.target.value })
                        }
                        placeholder="Institution"
                        className="flex-1 px-2.5 py-1 text-[13px] font-semibold bg-white border border-[#CBD5E1] rounded-[4px]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            education: prev.education.filter((x) => x.id !== edu.id),
                          }))
                        }
                        className="p-1 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={edu.location}
                        onChange={(e) =>
                          updateEducation(edu.id, { location: e.target.value })
                        }
                        placeholder="Location"
                        className="px-2.5 py-1 text-[12.5px] bg-white border border-[#CBD5E1] rounded-[4px]"
                      />
                      <input
                        type="text"
                        value={edu.date}
                        onChange={(e) => updateEducation(edu.id, { date: e.target.value })}
                        placeholder="Graduation date"
                        className="px-2.5 py-1 text-[12.5px] bg-white border border-[#CBD5E1] rounded-[4px]"
                      />
                    </div>
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                      placeholder="Degree & Honors"
                      className="w-full px-2.5 py-1 text-[12.5px] bg-white border border-[#CBD5E1] rounded-[4px]"
                    />
                    <div>
                      <label className="block text-[11px] text-[#64748B] mb-1">
                        Details (one line each: GPA, coursework, honors)
                      </label>
                      <textarea
                        rows={3}
                        value={edu.details.join('\n')}
                        onChange={(e) =>
                          updateEducation(edu.id, {
                            details: e.target.value.split('\n'),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#CBD5E1] rounded-[4px] resize-y"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(activeTab === 'experience' || activeTab === 'projects') && (() => {
              const listKey = activeTab;
              const entries = data[listKey];
              const heading =
                listKey === 'experience' ? 'Experience' : 'Projects & Leadership';
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[14px] font-bold text-[#111827]">{heading}</h2>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          [listKey]: [
                            ...prev[listKey],
                            {
                              id: `${listKey}-${Date.now()}`,
                              organization:
                                listKey === 'experience' ? 'Organization' : 'Project Name',
                              location:
                                listKey === 'experience' ? 'City, ST' : 'Tech Stack',
                              role: listKey === 'experience' ? 'Role / Title' : 'Role',
                              date: 'Month Year – Present',
                              bullets: ['Quantified impact using action verb and metric.'],
                            },
                          ],
                        }))
                      }
                      className="px-2.5 py-1 text-[11.5px] font-semibold text-[#A51C30] bg-[#FDF2F4] hover:bg-[#FCE4E8] rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>

                  {entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-[6px] border border-[#E2E8F0] bg-[#FAFAFC] space-y-2.5"
                    >
                      <div className="flex justify-between items-center gap-2">
                        <input
                          type="text"
                          value={entry.organization}
                          onChange={(e) =>
                            updateListEntry(listKey, entry.id, {
                              organization: e.target.value,
                            })
                          }
                          placeholder="Organization / Project"
                          className="flex-1 px-2.5 py-1 text-[13px] font-semibold bg-white border border-[#CBD5E1] rounded-[4px]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setData((prev) => ({
                              ...prev,
                              [listKey]: prev[listKey].filter((x) => x.id !== entry.id),
                            }))
                          }
                          className="p-1 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={entry.location}
                          onChange={(e) =>
                            updateListEntry(listKey, entry.id, { location: e.target.value })
                          }
                          placeholder="Location / Stack"
                          className="px-2.5 py-1 text-[12.5px] bg-white border border-[#CBD5E1] rounded-[4px]"
                        />
                        <input
                          type="text"
                          value={entry.date}
                          onChange={(e) =>
                            updateListEntry(listKey, entry.id, { date: e.target.value })
                          }
                          placeholder="Dates"
                          className="px-2.5 py-1 text-[12.5px] bg-white border border-[#CBD5E1] rounded-[4px]"
                        />
                      </div>
                      <input
                        type="text"
                        value={entry.role}
                        onChange={(e) =>
                          updateListEntry(listKey, entry.id, { role: e.target.value })
                        }
                        placeholder="Role / Title"
                        className="w-full px-2.5 py-1 text-[12.5px] bg-white border border-[#CBD5E1] rounded-[4px]"
                      />
                      <div>
                        <label className="block text-[11px] text-[#64748B] mb-1">
                          Bullet points (one per line)
                        </label>
                        <textarea
                          rows={4}
                          value={entry.bullets.join('\n')}
                          onChange={(e) =>
                            updateListEntry(listKey, entry.id, {
                              bullets: e.target.value.split('\n'),
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#CBD5E1] rounded-[4px] resize-y leading-relaxed"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {activeTab === 'skills' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[14px] font-bold text-[#111827]">
                    Skills &amp; Interests
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        skills: [
                          ...prev.skills,
                          { id: `sk-${Date.now()}`, label: 'Category', items: '' },
                        ],
                      }))
                    }
                    className="px-2.5 py-1 text-[11.5px] font-semibold text-[#A51C30] bg-[#FDF2F4] hover:bg-[#FCE4E8] rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                {data.skills.map((skill) => (
                  <div
                    key={skill.id}
                    className="p-3 rounded-[6px] border border-[#E2E8F0] bg-[#FAFAFC] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={skill.label}
                        onChange={(e) =>
                          updateSkill(skill.id, { label: e.target.value })
                        }
                        placeholder="Label (e.g. Technical)"
                        className="flex-1 px-2.5 py-1 text-[12.5px] font-semibold bg-white border border-[#CBD5E1] rounded-[4px]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            skills: prev.skills.filter((x) => x.id !== skill.id),
                          }))
                        }
                        className="p-1 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={skill.items}
                      onChange={(e) => updateSkill(skill.id, { items: e.target.value })}
                      placeholder="Python, SQL, React..."
                      className="w-full px-2.5 py-1 text-[12.5px] bg-white border border-[#CBD5E1] rounded-[4px]"
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'layout' && (
              <div className="space-y-5">
                <h2 className="text-[14px] font-bold text-[#111827]">
                  Harvard Template Layout
                </h2>

                <div>
                  <span className="block text-[12px] font-medium text-[#475569] mb-2">
                    Font size
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {([9.5, 10, 10.5, 11] as const).map((pt) => (
                      <button
                        key={pt}
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            style: { ...prev.style, fontSizePt: pt },
                          }))
                        }
                        className={`py-2 text-[12px] font-medium rounded-[5px] border cursor-pointer ${
                          data.style.fontSizePt === pt
                            ? 'border-[#A51C30] bg-[#FDF2F4] text-[#A51C30]'
                            : 'border-[#CBD5E1] text-[#374151] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {pt}pt
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[12px] font-medium text-[#475569] mb-2">
                    Page margins
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {([0.45, 0.6, 0.75] as const).map((inch) => (
                      <button
                        key={inch}
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            style: { ...prev.style, marginIn: inch },
                          }))
                        }
                        className={`py-2 text-[12px] font-medium rounded-[5px] border cursor-pointer ${
                          data.style.marginIn === inch
                            ? 'border-[#A51C30] bg-[#FDF2F4] text-[#A51C30]'
                            : 'border-[#CBD5E1] text-[#374151] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {inch} in
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[12px] font-medium text-[#475569] mb-2">
                    Section order
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          style: { ...prev.style, sectionOrder: 'education-first' },
                        }))
                      }
                      className={`py-2 text-[12px] font-medium rounded-[5px] border cursor-pointer ${
                        data.style.sectionOrder === 'education-first'
                          ? 'border-[#A51C30] bg-[#FDF2F4] text-[#A51C30]'
                          : 'border-[#CBD5E1] text-[#374151] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      Education First
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          style: { ...prev.style, sectionOrder: 'experience-first' },
                        }))
                      }
                      className={`py-2 text-[12px] font-medium rounded-[5px] border cursor-pointer ${
                        data.style.sectionOrder === 'experience-first'
                          ? 'border-[#A51C30] bg-[#FDF2F4] text-[#A51C30]'
                          : 'border-[#CBD5E1] text-[#374151] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      Experience First
                    </button>
                  </div>
                </div>

                <p className="text-[12px] text-[#64748B] leading-relaxed pt-2 border-t border-[#E2E8F0]">
                  Tip: Use <strong>Print / ATS PDF</strong> → <em>Save as PDF</em> for crisp selectable vector text that parses cleanly in applicant tracking systems.
                </p>
              </div>
            )}
          </div>
        </motion.aside>

        {/* Right Live US Letter Paper Preview */}
        <main className="flex-1 overflow-auto bg-[#DDE2E8] p-6 lg:p-10 flex justify-center items-start">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="bg-white shadow-[0_12px_40px_rgba(15,23,42,0.18)] border border-[#CBD5E1] flex-shrink-0"
            style={{ width: '816px', minHeight: '1056px' }}
          >
            <iframe
              ref={previewFrameRef}
              title="Harvard Resume Live Preview"
              srcDoc={previewHtml}
              className="w-[816px] h-[1056px] border-0 bg-white block"
            />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
