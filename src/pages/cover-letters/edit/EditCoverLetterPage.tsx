import { RichTextEditor } from "@/components/ui/RichTextEditor"
import { useRef } from "react"
import { useRouteLoaderData } from "react-router-dom"
import { Controller, FormProvider } from "react-hook-form"
import {
  Button,
  Divider,
  Field,
  FormSubmitBar,
  EditingContextBar,
  Heading1,
  Input,
  Subheading,
  Tooltip,
} from "@/components/ui"
import { usePageTitle } from "@/hooks/usePageTitle"
import useProtectedRouteData from "@/hooks/useProtectedRouteData"
import { useUnsavedChangesWarning } from "@/hooks/useUnsavedChangesWarning"
import { TagCombobox } from "@/components/tags"
import type { CoverLetter, Profile } from "@/db/db"
import { CoverLetterSyncCard } from "@/pages/cover-letters/create/components/CoverLetterSyncCard"
import { CoverLetterDateInput } from "@/pages/cover-letters/create/components/CoverLetterDateInput"
import { useEditCoverLetterForm } from "@/pages/cover-letters/edit/hooks/useEditCoverLetterForm"

export default function EditCoverLetterPage() {
  const { coverLetter } = useRouteLoaderData("cover-letter-edit") as { coverLetter: CoverLetter }
  const { profile } = useProtectedRouteData()

  usePageTitle("Edit Cover Letter")

  return <EditCoverLetterForm key={coverLetter.id} coverLetter={coverLetter} profile={profile} />
}

function EditCoverLetterForm({
  coverLetter,
  profile,
}: Readonly<{ coverLetter: CoverLetter; profile: Profile }>) {
  const titleFieldRef = useRef<HTMLDivElement>(null)
  const { form, onSubmit, isSubmitting, formError, isDirty, revert, setSyncProfile } =
    useEditCoverLetterForm(coverLetter, profile)

  useUnsavedChangesWarning(() => form.formState.isDirty)

  return (
    <section className="flex flex-col gap-6 pb-20">
      <EditingContextBar
        heading="Edit cover letter"
        control={form.control}
        fallbackTitle={coverLetter.title}
        titleFieldRef={titleFieldRef}
        titleInputId="cover-letter-title"
      />
      <header>
        <div className="flex flex-col gap-1">
          <Heading1>Edit cover letter</Heading1>
          <Subheading>{coverLetter.title}</Subheading>
        </div>
      </header>

      <FormProvider {...form}>
        <form onSubmit={onSubmit} className="contents">
          <Field
            ref={titleFieldRef}
            label="Title"
            inputId="cover-letter-title"
            required
            description="Doesn't appear on the letter itself."
            error={form.formState.errors.title?.message}
          >
            <Input
              id="cover-letter-title"
              placeholder="Backend Engineer Application"
              {...form.register("title")}
            />
          </Field>

          <Field label="Tags" inputId="cover-letter-tags">
            <Controller
              control={form.control}
              name="tagIds"
              render={({ field }) => (
                <TagCombobox
                  value={field.value}
                  onChange={field.onChange}
                  id="cover-letter-tags"
                  ariaLabel="Cover letter tags"
                />
              )}
            />
          </Field>

          <Divider className="border-gray-300" />

          <CoverLetterSyncCard control={form.control} onSyncChange={setSyncProfile} />

          <Divider className="border-gray-300" />

          <Field
            label="Subject"
            inputId="cover-letter-subject"
            error={form.formState.errors.subject?.message}
          >
            <Input
              id="cover-letter-subject"
              placeholder="Application for Backend Engineer"
              {...form.register("subject")}
            />
          </Field>

          <Field
            label="Date"
            inputId="cover-letter-date"
            description={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Leave empty to omit the date.</span>
                <Tooltip content="Change the cover letter date format in Settings → Documents.">
                  <button
                    type="button"
                    aria-label="Date format information"
                    className="text-xs underline"
                  >
                    Date display ⓘ
                  </button>
                </Tooltip>
              </span>
            }
            error={form.formState.errors.date?.message}
          >
            <Controller
              control={form.control}
              name="date"
              render={({ field }) => (
                <CoverLetterDateInput value={field.value} onChange={field.onChange} />
              )}
            />
          </Field>

          <Field
            label="Body"
            inputId="cover-letter-body"
            required
            error={form.formState.errors.body?.message}
          >
            <Controller
              control={form.control}
              name="body"
              render={({ field, fieldState }) => {
                return (
                  <RichTextEditor
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    placeholder="Write your cover letter…"
                    invalid={Boolean(fieldState.error)}
                    label="Cover letter body"
                  />
                )
              }}
            />
          </Field>

          {formError && (
            <div className="rounded-[10px] bg-red-50 border border-red-200 p-4 text-sm text-gray-600">
              {formError}
            </div>
          )}

          <FormSubmitBar>
            {isDirty && (
              <Button type="button" intent="secondary" onClick={revert} disabled={isSubmitting}>
                Revert
              </Button>
            )}
            <Button type="submit" disabled={!isDirty || isSubmitting}>
              {isSubmitting ? "Saving..." : "Save changes"}
            </Button>
          </FormSubmitBar>
        </form>
      </FormProvider>
    </section>
  )
}
