import { ProjectsEditor } from "./ProjectsSectionFields"
import { memo, useId } from "react"
import { Select, Textarea, Tooltip } from "@/components/ui"
import { Field } from "@/components/ui"
import type { ResumeSectionData } from "@/db/schemas"
import { ExperienceSectionFields } from "@/pages/resumes/create/components/experience"
import { InstitutionsEditor } from "@/pages/resumes/create/components/EducationSectionFields"
import { GroupsEditor } from "@/pages/resumes/create/components/SkillsSectionFields"
import { ListItemsEditor } from "@/pages/resumes/create/components/ListSectionFields"
import {
  getSectionErrors,
  useResumeFieldContext,
  type ParagraphSectionErrors,
  type ResumeFormData,
} from "@/pages/resumes/create/hooks/useCreateResumeForm"
import type { UseFormClearErrors } from "react-hook-form"
import { useSettings } from "@/hooks/useSettings"
import { DateFormatContext } from "./DateFormatContext"
import { getSectionDates, parseMonth, resolveSectionDateFormat } from "@/lib/documentDates"

type SectionFieldsProps = {
  section: ResumeSectionData
  label: string
  index: number
  onChange: (section: ResumeSectionData) => void
  clearErrors: UseFormClearErrors<ResumeFormData>
}

function SectionFieldsImpl(props: Readonly<SectionFieldsProps>) {
  const { section, label, index, onChange, clearErrors } = props
  const {
    formState: { errors },
  } = useResumeFieldContext()

  const sectionErrors = getSectionErrors(errors, index)
  const { settings } = useSettings()
  const defaultFormat = settings.documents.resumeDateFormat
  const effectiveFormat = resolveSectionDateFormat(section, defaultFormat)
  const explicitFormat = "date_format" in section ? section.date_format : undefined
  const editDateFormat =
    explicitFormat ??
    (getSectionDates(section).some(
      (value) => parseMonth(value) || /^\d{4}$/.test(value?.trim() ?? ""),
    )
      ? effectiveFormat
      : "default")

  const textInputId = useId()

  switch (section.type) {
    case "paragraph": {
      const textError = (sectionErrors as ParagraphSectionErrors | undefined)?.text?.message

      return (
        <Field label="Paragraph" inputId={textInputId} error={textError}>
          <Textarea
            id={textInputId}
            aria-label={`${label} text`}
            placeholder="A short paragraph..."
            value={section.text}
            rows={4}
            onChange={(event) =>
              onChange({ ...section, type: "paragraph", text: event.target.value })
            }
          />
        </Field>
      )
    }
    case "education":
      return (
        <DateFormatContext.Provider value={effectiveFormat}>
          <DateFormatControl
            value={editDateFormat}
            defaultFormat={defaultFormat}
            onChange={(date_format) => onChange({ ...section, date_format })}
          />
          <InstitutionsEditor
            sectionIndex={index}
            institutions={section.institutions}
            onChange={(institutions) =>
              onChange({
                ...section,
                date_format: editDateFormat,
                institutions,
              })
            }
            clearErrors={clearErrors}
          />
          <LegacyYearDateNote section={section} format={effectiveFormat} />
        </DateFormatContext.Provider>
      )
    case "skills":
      return (
        <GroupsEditor
          sectionIndex={index}
          groups={section.groups}
          onChange={(groups) => onChange({ ...section, type: "skills", groups })}
          clearErrors={clearErrors}
        />
      )
    case "experience":
      return (
        <DateFormatContext.Provider value={effectiveFormat}>
          <DateFormatControl
            value={editDateFormat}
            defaultFormat={defaultFormat}
            onChange={(date_format) => onChange({ ...section, date_format })}
          />
          <ExperienceSectionFields
            sectionIndex={index}
            companies={section.companies}
            onChange={(companies) =>
              onChange({
                ...section,
                date_format: editDateFormat,
                companies,
              })
            }
            clearErrors={clearErrors}
          />
          <LegacyYearDateNote section={section} format={effectiveFormat} />
        </DateFormatContext.Provider>
      )
    case "projects":
      return (
        <DateFormatContext.Provider value={effectiveFormat}>
          <DateFormatControl
            value={editDateFormat}
            defaultFormat={defaultFormat}
            onChange={(date_format) => onChange({ ...section, date_format })}
          />
          <ProjectsEditor
            sectionIndex={index}
            projects={section.projects}
            onChange={(projects) =>
              onChange({
                ...section,
                date_format: editDateFormat,
                projects,
              })
            }
            clearErrors={clearErrors}
          />
          <LegacyYearDateNote section={section} format={effectiveFormat} />
        </DateFormatContext.Provider>
      )
    case "list":
      return (
        <DateFormatContext.Provider value={effectiveFormat}>
          <DateFormatControl
            value={editDateFormat}
            defaultFormat={defaultFormat}
            onChange={(date_format) => onChange({ ...section, date_format })}
          />
          <ListItemsEditor
            sectionIndex={index}
            items={section.items}
            onChange={(items) => onChange({ ...section, date_format: editDateFormat, items })}
            clearErrors={clearErrors}
          />
          <LegacyYearDateNote section={section} format={effectiveFormat} />
        </DateFormatContext.Provider>
      )
  }
}

function LegacyYearDateNote({
  section,
  format,
}: {
  section: ResumeSectionData
  format: "short" | "long" | "year"
}) {
  if (format === "year") return null
  const hasYear = getSectionDates(section).some((value) => /^\d{4}$/.test(value?.trim() ?? ""))
  if (!hasYear) return null
  return (
    <p className="text-xs text-amber-700">
      Some saved dates contain only a year. January is assumed; choose a month where needed.
    </p>
  )
}

function DateFormatControl({
  value,
  defaultFormat,
  onChange,
}: {
  value?: "short" | "long" | "year" | "default"
  defaultFormat: "short" | "long" | "year"
  onChange: (value: "short" | "long" | "year" | "default") => void
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <p className="text-sm font-medium">Show dates as</p>
        <Tooltip content="You can use a different format for this section.">
          <button
            type="button"
            aria-label="Date format information"
            className="rounded-full px-1 text-xs text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-gray-600 data-popup-open:bg-gray-100"
          >
            ⓘ
          </button>
        </Tooltip>
      </div>
      <Select
        aria-label="Show dates as"
        value={value ?? "default"}
        onValueChange={onChange}
        options={[
          {
            value: "default",
            label: `Document default (${defaultFormat === "year" ? "YYYY" : defaultFormat === "short" ? "Mon YYYY" : "Month YYYY"})`,
          },
          { value: "long", label: "Month YYYY" },
          { value: "short", label: "Mon YYYY" },
          { value: "year", label: "YYYY" },
        ]}
      />
    </div>
  )
}

export const SectionFields = memo(SectionFieldsImpl)
