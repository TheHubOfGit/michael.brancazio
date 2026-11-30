export type ResumeSite = 'portfolio' | 'os';

export interface ResumeVisibility {
  portfolio: boolean;
  os: boolean;
  chatbot: boolean;
}

export type ResumeBullet = string | { text: string; children?: string[] };

export interface ResumeRole {
  id: string;
  bucket: 'current' | 'previous' | 'consulting';
  title: string;
  dates: string;
  bullets: ResumeBullet[];
  visibility?: Partial<ResumeVisibility>;
}

export interface ResumeJob {
  id: string;
  org: string;
  short: string;
  logoFile: string;
  logoAlt?: string;
  location: string;
  section: 'experience' | 'consulting';
  kind: 'full-time' | 'consulting';
  color: string;
  tag: string;
  parttime?: boolean;
  visibility: ResumeVisibility;
  roles: ResumeRole[];
}

export interface ResumeEducation {
  degree: string;
  school: string;
  date: string;
  logoFile: string;
}

export interface ResumeSkillTag {
  name: string;
  id?: string;
  tooltipTitle?: string;
  tooltipLines?: string[];
  tooltipClass?: string;
}

export interface ResumeSkillGroup {
  group: string;
  items: string[];
}

export interface ResumeCertification {
  name: string;
  sub: string;
  logoFile?: string;
  logoAlt?: string;
  color?: string;
  icon?: string;
}

export interface ResumeMembership {
  name: string;
  sub: string;
  icon?: string;
}

export interface ResumeCapability {
  icon: string;
  color: string;
  title: string;
  text: string;
}

export interface ResumeProject {
  id: string;
  title: string;
  job?: string;
  org?: string;
  url?: string;
  year: string;
  icon: string;
  color: string;
  file: string;
  ext: string;
  desc: string;
  impact: string;
  tags: string[];
  visibility?: Partial<ResumeVisibility>;
}

export interface ResumeData {
  version: number;
  contact: {
    name: string;
    title: string;
    email: string;
    phone: string;
    phoneRaw: string;
    linkedin: string;
    linkedinLabel: string;
    location: string;
  };
  summary: string;
  dataStart: {
    year: number;
    month: number;
  };
  chatNotes: string[];
  jobs: ResumeJob[];
  education: ResumeEducation[];
  skillTags: ResumeSkillTag[];
  skillGroups: ResumeSkillGroup[];
  certifications: ResumeCertification[];
  memberships: ResumeMembership[];
  capabilities: ResumeCapability[];
  projects: ResumeProject[];
}

export type PublicResumeRole = Omit<ResumeRole, 'visibility'>;
export type PublicResumeJob = Omit<ResumeJob, 'visibility' | 'roles'> & { roles: PublicResumeRole[] };
export type PublicResumeProject = Omit<ResumeProject, 'visibility'>;

export interface PublicResumePayload {
  version: number;
  site: ResumeSite;
  contact: ResumeData['contact'];
  summary: string;
  dataStart: ResumeData['dataStart'];
  jobs: PublicResumeJob[];
  education: ResumeEducation[];
  skillTags: ResumeSkillTag[];
  skillGroups: ResumeSkillGroup[];
  certifications: ResumeCertification[];
  memberships: ResumeMembership[];
  capabilities: ResumeCapability[];
  projects: PublicResumeProject[];
}
