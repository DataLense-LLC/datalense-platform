export type SectionType =
  | 'navbar'
  | 'hero'
  | 'features'
  | 'cards'
  | 'stats'
  | 'pricing'
  | 'testimonial'
  | 'cta'
  | 'contact'
  | 'footer';

export interface BuilderSection {
  id: string;
  type: SectionType;
  label: string;
  heading: string;
  subheading: string;
  primaryCta?: string;
  secondaryCta?: string;
  items?: { title: string; body: string; meta?: string }[];
  bgColor: string;
  textColor: string;
  paddingY: number;
}

export interface BuilderTheme {
  accent: string;
  fontFamily: string;
  borderRadius: number;
  dark: boolean;
}

export interface BuilderTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  previewBg: string;
  previewAccent: string;
  theme: BuilderTheme;
  sections: BuilderSection[];
}

export interface BuilderProject {
  title: string;
  templateId: string;
  theme: BuilderTheme;
  sections: BuilderSection[];
  useCustomCode: boolean;
  customHtml: string;
}
