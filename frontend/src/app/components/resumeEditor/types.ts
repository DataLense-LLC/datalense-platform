export interface EducationEntry {
  id: string;
  institution: string;
  location: string;
  degree: string;
  date: string;
  details: string[];
}

export interface ExperienceEntry {
  id: string;
  organization: string;
  location: string;
  role: string;
  date: string;
  bullets: string[];
}

export interface SkillGroup {
  id: string;
  label: string;
  items: string;
}

export interface ResumeStyleOptions {
  fontSizePt: 9.5 | 10 | 10.5 | 11;
  marginIn: 0.45 | 0.6 | 0.75;
  sectionOrder: 'education-first' | 'experience-first';
}

export interface HarvardResumeData {
  fullName: string;
  location: string;
  phone: string;
  email: string;
  links: string;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  projects: ExperienceEntry[];
  skills: SkillGroup[];
  style: ResumeStyleOptions;
}
