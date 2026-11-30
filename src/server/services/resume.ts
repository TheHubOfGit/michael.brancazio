import rawResume from '../../data/resume.json';
import {
  PublicResumeJob,
  PublicResumePayload,
  PublicResumeProject,
  PublicResumeRole,
  ResumeBullet,
  ResumeData,
  ResumeJob,
  ResumeProject,
  ResumeRole,
  ResumeSite,
} from '../types/resume';

const resume = rawResume as ResumeData;

function isRoleVisible(job: ResumeJob, role: ResumeRole, channel: keyof ResumeJob['visibility']): boolean {
  if (!job.visibility[channel]) return false;
  if (role.visibility && role.visibility[channel] === false) return false;
  return true;
}

function stripRole(role: ResumeRole): PublicResumeRole {
  const { visibility: _visibility, ...publicRole } = role;
  return publicRole;
}

function stripJob(job: ResumeJob, roles: PublicResumeRole[]): PublicResumeJob {
  const { visibility: _visibility, roles: _roles, ...publicJob } = job;
  return { ...publicJob, roles };
}

function stripProject(project: ResumeProject): PublicResumeProject {
  const { visibility: _visibility, ...publicProject } = project;
  return publicProject;
}

export function parseResumeSite(value: string | null): ResumeSite | null {
  if (!value || value === 'portfolio') return 'portfolio';
  if (value === 'os') return 'os';
  return null;
}

/**
 * Returns only the resume records explicitly enabled for the requested site.
 * Hidden jobs, hidden roles, projects tied to hidden jobs, and visibility flags
 * are stripped server-side before anything leaves the Worker.
 */
export function getPublicResume(site: ResumeSite): PublicResumePayload {
  const visibleJobs: PublicResumeJob[] = [];
  const visibleJobIds = new Set<string>();

  for (const job of resume.jobs) {
    const roles = job.roles.filter((role) => isRoleVisible(job, role, site)).map(stripRole);
    if (!roles.length) continue;
    visibleJobIds.add(job.id);
    visibleJobs.push(stripJob(job, roles));
  }

  const visibleProjects = resume.projects
    .filter((project) => {
      if (project.visibility && project.visibility[site] === false) return false;
      if (project.job && !visibleJobIds.has(project.job)) return false;
      return true;
    })
    .map(stripProject);

  return {
    version: resume.version,
    site,
    contact: resume.contact,
    summary: resume.summary,
    dataStart: resume.dataStart,
    jobs: visibleJobs,
    education: resume.education,
    skillTags: resume.skillTags,
    skillGroups: resume.skillGroups,
    certifications: resume.certifications,
    memberships: resume.memberships,
    capabilities: resume.capabilities,
    projects: visibleProjects,
  };
}

function formatBullet(bullet: ResumeBullet): string {
  if (typeof bullet === 'string') return `  - ${bullet}`;
  const children = (bullet.children || []).map((child) => `    - ${child}`).join('\n');
  return children ? `  - ${bullet.text}\n${children}` : `  - ${bullet.text}`;
}

/**
 * Builds the canonical server-side portfolio context for text and voice chats.
 * Only jobs, roles, and projects explicitly allowed for `chatbot` are included.
 */
export function buildResumeChatContext(): string {
  const lines: string[] = [];
  const { contact, summary, education, skillGroups, certifications, memberships, chatNotes } = resume;

  lines.push(`PROFILE: ${contact.name} — ${contact.title}`);
  lines.push(`LOCATION: ${contact.location}`);
  lines.push(`CONTACT: ${contact.email} | ${contact.phone} | ${contact.linkedin}`);
  lines.push(`SUMMARY: ${summary}`);

  const chatJobIds = new Set<string>();
  const experienceJobs: string[] = [];
  const consultingJobs: string[] = [];

  for (const job of resume.jobs) {
    const roles = job.roles.filter((role) => isRoleVisible(job, role, 'chatbot'));
    if (!roles.length) continue;
    chatJobIds.add(job.id);

    const block = roles
      .map((role) => [
        `- ${role.title} at ${job.org} (${role.dates})`,
        ...role.bullets.map(formatBullet),
      ].join('\n'))
      .join('\n');

    if (job.section === 'consulting') consultingJobs.push(block);
    else experienceJobs.push(block);
  }

  if (experienceJobs.length) {
    lines.push('\nEXPERIENCE:\n' + experienceJobs.join('\n'));
  }
  if (consultingJobs.length) {
    lines.push('\nCONSULTING:\n' + consultingJobs.join('\n'));
  }

  const chatProjects = resume.projects.filter((project) => {
    if (project.visibility && project.visibility.chatbot === false) return false;
    if (project.job && !chatJobIds.has(project.job)) return false;
    return true;
  });

  if (chatProjects.length) {
    lines.push(
      '\nPROJECTS:\n' +
      chatProjects
        .map((project) => `- ${project.title} (${project.year}): ${project.desc} Impact: ${project.impact}`)
        .join('\n')
    );
  }

  lines.push(
    '\nEDUCATION:\n' +
    education.map((entry) => `- ${entry.degree}, ${entry.school} (${entry.date})`).join('\n')
  );

  lines.push(
    '\nSKILLS:\n' +
    skillGroups.map((group) => `- ${group.group}: ${group.items.join(', ')}`).join('\n')
  );

  lines.push(
    '\nCERTIFICATIONS:\n' +
    certifications.map((cert) => `- ${cert.name} (${cert.sub})`).join('\n')
  );

  lines.push(
    '\nPROFESSIONAL MEMBERSHIPS:\n' +
    memberships.map((membership) => `- ${membership.name} (${membership.sub})`).join('\n')
  );

  if (chatNotes.length) {
    lines.push('\nNOTES:\n' + chatNotes.map((note) => `- ${note}`).join('\n'));
  }

  return lines.join('\n');
}
