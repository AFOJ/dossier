import { useCallback, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { useNavigate } from "react-router-dom"
import { zodResolver } from "@hookform/resolvers/zod"
import { useToast } from "@/components/toast"
import type { Profile, Resume } from "@/db/db"
import type { ResumeSection } from "@/db/types"
import { ResumeConflictError, updateResume } from "@/db/resume"
import { releaseUnsavedChangesGuard } from "@/lib/unsavedChangesGuard"

import { useUndoHistory } from "@/hooks/useUndoHistory"
import {
  createSectionMutations,
  createResumeFormSchema,
  type FormSection,
  type ResumeFormData,
} from "@/pages/resumes/create/hooks/useCreateResumeForm"
import { replaySections } from "@/pages/resumes/create/hooks/sectionsHistory"

export function useEditResumeForm(resume: Resume, profile: Profile) {
  const toast = useToast()
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loadedUpdatedAt] = useState(() => resume.updatedAt)
  const [hasSaveConflict, setHasSaveConflict] = useState(false)

  const defaultValues = useMemo(() => toEditValues(resume, profile), [resume, profile])

  const form = useForm<ResumeFormData>({
    resolver: zodResolver(createResumeFormSchema(defaultValues.phone)),
    defaultValues,
  })

  const isDirty = form.formState.isDirty

  const history = useUndoHistory<FormSection[]>({
    read: () => getValues("sections") as FormSection[],
    apply: (sections) => {
      setValue("sections", replaySections(sections, getValues("sections") as FormSection[]), {
        shouldDirty: true,
      })
      // A snapshot carries no error state, and undo shifts indices, so the old
      // paths no longer describe the same sections. Errors re-derive on the next
      // interaction or submit.
      clearErrors("sections")
    },
  })
  const { record, clear: clearHistory } = history

  const discard = useCallback(() => {
    form.reset(defaultValues)
    clearHistory()
  }, [clearHistory, defaultValues, form])

  const onSubmit = form.handleSubmit(async (data) => {
    if (hasSaveConflict) return
    try {
      setIsSubmitting(true)
      form.clearErrors("root")

      await updateResume(
        resume.id!,
        {
          title: data.title,
          sections: data.sections,
          tagIds: data.tagIds,
          syncProfile: data.syncProfile,
          contact: data.syncProfile
            ? null
            : {
                full_name: data.fullName ?? "",
                email: data.email || null,
                phone: data.phone || null,
                location: data.location || null,
                links: data.socials,
                role: data.jobTitle || null,
              },
        },
        { expectedUpdatedAt: loadedUpdatedAt },
      )

      // Reset to the raw (keyed) current values so the form is pristine
      // without losing the identity keys used for stable list rendering.
      form.reset(form.getValues())
      clearHistory()
      toast.success("Resume saved", `"${data.title}" has been saved.`)
      releaseUnsavedChangesGuard()
      navigate("/app/resumes")
    } catch (error) {
      if (error instanceof ResumeConflictError) {
        setHasSaveConflict(true)
        form.setError("root", { type: "conflict", message: error.message })
        return
      }
      form.setError("root", {
        type: "manual",
        message: "Failed to save resume. Please try again.",
      })
      toast.error("Failed to save resume", "Please try again.")

      console.error("Failed to save resume:", error)
    } finally {
      setIsSubmitting(false)
    }
  })

  const { setValue, getValues, clearErrors } = form

  const { addSection, removeSection, reorderSection, updateSection } = useMemo(
    () => createSectionMutations({ setValue, getValues, clearErrors, record }),
    [setValue, getValues, clearErrors, record],
  )

  const setSyncProfile = useCallback(
    (sync: boolean) => {
      setValue("syncProfile", sync, { shouldDirty: true })

      if (sync) {
        // Turning sync back on discards local edits in favour of the profile.
        Object.entries(profileToContactValues(profile)).forEach(([key, value]) => {
          ;(
            form as unknown as {
              setValue: (name: string, value: unknown) => void
            }
          ).setValue(key, value)
        })
      }
    },
    [form, profile, setValue],
  )

  return {
    form,
    isDirty,
    isSubmitting,
    hasSaveConflict,
    discard,
    onSubmit,
    addSection,
    removeSection,
    reorderSection,
    updateSection,
    setSyncProfile,
    formError: form.formState.errors.root?.message,
    undo: history.undo,
    redo: history.redo,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  }
}

function toEditValues(resume: Resume, profile: Profile): ResumeFormData {
  return {
    title: resume.title,
    tagIds: resume.tagIds,
    syncProfile: resume.syncProfile ?? true,
    ...contactDefaults(resume, profile),
    sections: resume.sections.map((section) => ({
      ...withGeneratedKeys(section),
      _key: crypto.randomUUID(),
    })) as FormSection[],
  }
}

function contactDefaults(resume: Resume, profile: Profile) {
  if (resume.contact && !resume.syncProfile) {
    return {
      fullName: resume.contact.full_name,
      jobTitle: resume.contact.role ?? "",
      location: resume.contact.location ?? "",
      phone: resume.contact.phone ?? "",
      email: resume.contact.email ?? "",
      socials: resume.contact.links.map((link) => ({
        label: link.label,
        url: link.url,
      })),
    }
  }

  return profileToContactValues(profile)
}

function profileToContactValues(profile: Profile) {
  return {
    fullName: profile.full_name,
    jobTitle: profile.role ?? "",
    location: profile.location ?? "",
    phone: profile.phone ?? "",
    email: profile.email ?? "",
    socials: profile.links.map((link) => ({
      label: link.label,
      url: link.url,
    })),
  }
}

function withGeneratedKeys(section: ResumeSection): ResumeSection {
  switch (section.type) {
    case "projects":
      return {
        ...section,
        projects: section.projects.map((project) => ({
          ...project,
          _key: crypto.randomUUID(),
          bullets: project.bullets.map((bullet) => ({ ...bullet, _key: crypto.randomUUID() })),
        })),
      }
    case "paragraph":
      return section
    case "education":
      return {
        ...section,
        institutions: section.institutions.map((institution) => ({
          ...institution,
          _key: crypto.randomUUID(),
        })),
      }
    case "skills":
      return {
        ...section,
        groups: section.groups.map((group) => ({
          ...group,
          _key: crypto.randomUUID(),
        })),
      }
    case "experience":
      return {
        ...section,
        companies: section.companies.map((company) => ({
          ...company,
          _key: crypto.randomUUID(),
          roles: company.roles.map((role) => ({
            ...role,
            _key: crypto.randomUUID(),
            bullets: role.bullets.map((bullet) => ({
              ...bullet,
              _key: crypto.randomUUID(),
            })),
          })),
        })),
      }
    case "list":
      return {
        ...section,
        items: section.items.map((item) => ({
          ...item,
          _key: crypto.randomUUID(),
        })),
      }
  }
}
