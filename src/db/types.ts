export interface Link {
  label: string
  url: string
}

export interface SkillGroup {
  title: string
  items: string[]
}

export interface EducationalInstitution {
  name: string
  degree: string
  grade?: string
  start_date: string
  end_date: string
  location: string
  paragraph?: string
}

export interface ExperienceCompanyRole {
  job_title: string
  employment_type?: string
  location?: string
  start_date?: string
  end_date?: string
  bullets: ExperienceCompanyRoleBullet[]
}

export type ExperienceCompanyRoleBullet =
  { type: "text"; text: string } | { type: "text-with-title"; title: string; text: string }

export interface ExperienceCompany {
  company_name: string
  company_website?: string
  start_date: string
  end_date?: string
  roles: ExperienceCompanyRole[]
}

export interface ResumeProject {
  name: string
  url?: string
  technologies: string[]
  start_date?: string
  end_date?: string
  bullets: ExperienceCompanyRoleBullet[]
}

export interface ListItem {
  title?: string
  url?: string
  description: string
  date?: string
}

export type ResumeSection =
  | {
      type: "projects"
      title: string
      projects: ResumeProject[]
      date_format?: "short" | "long" | "year" | "default"
    }
  | { type: "paragraph"; title: string; text: string }
  | {
      type: "education"
      title: string
      institutions: EducationalInstitution[]
      date_format?: "short" | "long" | "year" | "default"
    }
  | { type: "skills"; title: string; groups: SkillGroup[] }
  | {
      type: "experience"
      title: string
      companies: ExperienceCompany[]
      date_format?: "short" | "long" | "year" | "default"
    }
  | {
      type: "list"
      title: string
      items: ListItem[]
      date_format?: "short" | "long" | "year" | "default"
    }
