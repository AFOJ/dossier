import { renderHook, act, waitFor } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  itemKey,
  replaceKeyed,
  useCreateResumeForm,
} from "@/pages/resumes/create/hooks/useCreateResumeForm"
import { createResume } from "@/db/resume"
import { DEFAULT_SETTINGS } from "@/db/settings"
import { DEFAULT_RESUME_TITLE_FORMAT, renderTitle } from "@/lib/titleFormat"
import type { Profile } from "@/db/db"

vi.mock("@/db/resume", () => ({
  createResume: vi.fn(),
}))

const profile: Profile = {
  id: 1,
  full_name: "Jane Roe",
  role: "Farmer",
  email: "jane@example.com",
  phone: null,
  location: null,
  links: [],
}

const mockNavigate = vi.fn()
vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}))

const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
}

vi.mock("@/components/toast", () => ({
  useToast: () => mockToast,
}))

function getSections(result: { current: ReturnType<typeof useCreateResumeForm> }) {
  return result.current.form.getValues("sections")
}

describe("useCreateResumeForm", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("starts from the default title format and no sections", () => {
    const { result } = renderHook(() => useCreateResumeForm())

    expect(result.current.form.getValues()).toEqual({
      title: renderTitle(DEFAULT_RESUME_TITLE_FORMAT),
      tagIds: [],
      syncProfile: true,
      fullName: "",
      jobTitle: "",
      location: "",
      phone: "",
      email: "",
      socials: [],
      sections: [],
    })
  })

  it("adds default sections per type", () => {
    const { result } = renderHook(() => useCreateResumeForm())

    act(() => {
      result.current.addSection("paragraph")
      result.current.addSection("experience")
    })

    const sections = getSections(result)
    expect(stripKeys(sections)).toEqual([
      { type: "paragraph", title: "", text: "" },
      {
        type: "experience",
        title: "",
        date_format: "default",
        companies: [{ company_name: "", start_date: "", end_date: undefined, roles: [] }],
      },
    ])
    expect((sections[0] as { _key?: string })._key).toEqual(expect.any(String))
  })

  it("removes and reorders sections", () => {
    const { result } = renderHook(() => useCreateResumeForm())

    act(() => {
      result.current.addSection("paragraph")
      result.current.addSection("skills")
      result.current.addSection("education")
    })

    act(() => {
      result.current.reorderSection(2, 1)
    })

    expect(getSections(result).map((s) => s.type)).toEqual(["paragraph", "education", "skills"])

    act(() => {
      result.current.reorderSection(0, 2)
    })

    expect(getSections(result).map((s) => s.type)).toEqual(["education", "skills", "paragraph"])

    act(() => {
      result.current.removeSection(0)
    })

    expect(getSections(result).map((s) => s.type)).toEqual(["skills", "paragraph"])
  })

  it("no-ops an out-of-bounds or no-op reorder", () => {
    const { result } = renderHook(() => useCreateResumeForm())

    act(() => {
      result.current.addSection("paragraph")
      result.current.addSection("skills")
    })

    act(() => {
      result.current.reorderSection(0, 5)
      result.current.reorderSection(1, 1)
    })

    expect(getSections(result).map((s) => s.type)).toEqual(["paragraph", "skills"])
  })

  it("updates a section in place preserving position", () => {
    const { result } = renderHook(() => useCreateResumeForm())

    act(() => {
      result.current.addSection("paragraph")
      result.current.addSection("education")
    })

    act(() => {
      result.current.updateSection(0, {
        type: "paragraph",
        title: "Section",
        text: "Hello",
      })
    })

    const sections = getSections(result)
    expect((sections[0] as { text?: string }).text).toBe("Hello")
    expect(sections[1]?.type).toBe("education")
  })

  function stripKeys<T>(value: T): T {
    if (Array.isArray(value)) return value.map(stripKeys) as T
    if (value && typeof value === "object") {
      const clone: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(value)) {
        if (k !== "_key") clone[k] = stripKeys(v)
      }
      return clone as T
    }
    return value
  }

  it("does not submit without a title", async () => {
    const { result } = renderHook(() => useCreateResumeForm())

    act(() => {
      result.current.form.setValue("title", "")
    })

    await act(async () => {
      await result.current.onSubmit()
    })

    expect(createResume).not.toHaveBeenCalled()
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(result.current.form.formState.errors.title?.message).toBe("Title is required")
  })

  it("pre-fills the title from the format setting, leaving the form pristine", () => {
    const { result } = renderHook(() =>
      useCreateResumeForm(profile, {
        ...DEFAULT_SETTINGS,
        documents: {
          ...DEFAULT_SETTINGS.documents,
          defaultResumeTitleFormat: "{profile.role} CV {year}",
        },
      }),
    )

    expect(result.current.form.getValues("title")).toBe(
      renderTitle("{profile.role} CV {year}", { profile }),
    )
    // Crucially not an unsaved edit: opening the page must not enable Save.
    expect(result.current.isDirty).toBe(false)
  })

  it("starts with an empty title when the resume default is blank", () => {
    const { result } = renderHook(() =>
      useCreateResumeForm(profile, {
        ...DEFAULT_SETTINGS,
        documents: { ...DEFAULT_SETTINGS.documents, defaultResumeTitleFormat: "" },
      }),
    )

    expect(result.current.form.getValues("title")).toBe("")
    expect(result.current.isDirty).toBe(false)
  })

  it("honours the default sync setting", () => {
    const synced = renderHook(() => useCreateResumeForm(profile, DEFAULT_SETTINGS))
    const unsynced = renderHook(() =>
      useCreateResumeForm(profile, {
        ...DEFAULT_SETTINGS,
        documents: { ...DEFAULT_SETTINGS.documents, defaultSyncProfile: false },
      }),
    )

    expect(synced.result.current.form.getValues("syncProfile")).toBe(true)
    expect(unsynced.result.current.form.getValues("syncProfile")).toBe(false)
  })

  it("applies stored settings that arrive after mount", () => {
    const stored = {
      ...DEFAULT_SETTINGS,
      documents: { ...DEFAULT_SETTINGS.documents, defaultSyncProfile: false },
    }
    // useSettings hands the form DEFAULT_SETTINGS until the stored row resolves.
    const { result, rerender } = renderHook(
      ({ loaded }: { loaded: boolean }) =>
        useCreateResumeForm(profile, loaded ? stored : DEFAULT_SETTINGS, loaded),
      { initialProps: { loaded: false } },
    )

    expect(result.current.form.getValues("syncProfile")).toBe(true)

    rerender({ loaded: true })

    expect(result.current.form.getValues("syncProfile")).toBe(false)
    expect(result.current.isDirty).toBe(false)
  })

  it("keeps an edited field but still applies settings to the untouched ones", () => {
    const stored = {
      ...DEFAULT_SETTINGS,
      documents: {
        ...DEFAULT_SETTINGS.documents,
        defaultSyncProfile: false,
        defaultResumeTitleFormat: "{profile.role} CV {year}",
      },
    }
    const { result, rerender } = renderHook(
      ({ loaded }: { loaded: boolean }) =>
        useCreateResumeForm(profile, loaded ? stored : DEFAULT_SETTINGS, loaded),
      { initialProps: { loaded: false } },
    )

    act(() => {
      result.current.form.setValue("title", "My own title", { shouldDirty: true })
    })

    rerender({ loaded: true })

    expect(result.current.form.getValues("title")).toBe("My own title")
    expect(result.current.form.getValues("syncProfile")).toBe(false)
    expect(result.current.isDirty).toBe(true)
  })

  it("creates the resume with the entered data on submit", async () => {
    vi.mocked(createResume).mockResolvedValueOnce("new-id")

    const { result } = renderHook(() => useCreateResumeForm())

    act(() => {
      result.current.form.setValue("title", "My Resume")
      result.current.addSection("paragraph")
      result.current.updateSection(0, {
        type: "paragraph",
        text: "Hello",
        title: "Summary",
      })
    })

    await act(async () => {
      await result.current.onSubmit()
    })

    expect(createResume).toHaveBeenCalledWith(
      "My Resume",
      [{ type: "paragraph", text: "Hello", title: "Summary" }],
      { tagIds: [], syncProfile: true, contact: null },
    )
    expect(mockToast.success).toHaveBeenCalledWith(
      "Resume created",
      '"My Resume" has been created.',
    )
    expect(mockNavigate).toHaveBeenCalledWith("/app/resumes")
  })

  it("never persists the _key identity fields", async () => {
    const { result } = renderHook(() => useCreateResumeForm())

    act(() => {
      result.current.form.setValue("title", "My Resume")
      result.current.addSection("experience")
      result.current.updateSection(0, {
        type: "experience",
        title: "Experience",
        companies: [
          {
            company_name: "Spotify",
            start_date: "2020-01",
            end_date: "2024-06",
            roles: [
              {
                job_title: "Data Analyst",
                start_date: "2020-01",
                end_date: "2022-05",
                bullets: [{ type: "text", text: "Shipped things" }],
              },
            ],
          },
        ],
      })
    })

    // The form really is holding keys at this point.
    expect(JSON.stringify(result.current.form.getValues("sections"))).toContain("_key")

    await act(async () => {
      await result.current.onSubmit()
    })

    const sections = vi.mocked(createResume).mock.calls[0][1]

    expect(JSON.stringify(sections)).not.toContain("_key")
  })

  it("shows an error toast when creation fails", async () => {
    vi.mocked(createResume).mockRejectedValueOnce(new Error("Boom"))

    const { result } = renderHook(() => useCreateResumeForm())

    act(() => {
      result.current.form.setValue("title", "My Resume")
      result.current.form.setValue("sections", [
        { type: "paragraph", text: "Hi", title: "Summary" },
      ])
    })

    await act(async () => {
      await result.current.onSubmit()
    })

    await waitFor(() => {
      expect(result.current.formError).toBe("Failed to create resume. Please try again.")
    })

    expect(mockToast.error).toHaveBeenCalledWith("Failed to create resume", "Please try again.")
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it("passes contact details when profile sync is off", async () => {
    vi.mocked(createResume).mockResolvedValueOnce("new-id")

    const profile = {
      id: 1,
      full_name: "John Doe",
      role: "Engineer",
      email: "john@doe.com",
      phone: null,
      location: null,
      links: [{ label: "GitHub", url: "https://github.com/johndoe" }],
    }

    const { result } = renderHook(() => useCreateResumeForm(profile))

    act(() => {
      result.current.form.setValue("title", "My Resume")
      result.current.setSyncProfile(false)
    })

    await act(async () => {
      await result.current.onSubmit()
    })

    expect(createResume).toHaveBeenCalledWith("My Resume", [], {
      tagIds: [],
      syncProfile: false,
      contact: {
        full_name: "John Doe",
        email: "john@doe.com",
        phone: null,
        location: null,
        links: [{ label: "GitHub", url: "https://github.com/johndoe" }],
        role: "Engineer",
      },
    })
  })

  it("resets contact edits when sync is turned back on", () => {
    const profile = {
      id: 1,
      full_name: "John Doe",
      role: null,
      email: null,
      phone: null,
      location: null,
      links: [],
    }

    const { result } = renderHook(() => useCreateResumeForm(profile))

    act(() => {
      result.current.setSyncProfile(false)
      result.current.form.setValue("fullName", "Locally Edited")
      result.current.setSyncProfile(true)
    })

    expect(result.current.form.getValues("syncProfile")).toBe(true)
    expect(result.current.form.getValues("fullName")).toBe("John Doe")
  })

  describe("section guardrails", () => {
    it("blocks an empty paragraph section", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("paragraph")
        result.current.updateSection(0, {
          type: "paragraph",
          text: "",
          title: "Summary",
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()
      expect(
        result.current.form.getFieldState("sections.0.text", result.current.form.formState).error
          ?.message,
      ).toBe("Paragraph cannot be empty")
    })

    it("blocks an education section without institutions", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("education")
        result.current.updateSection(0, {
          type: "education",
          institutions: [],
          title: "Education",
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()
      expect(
        result.current.form.getFieldState("sections.0.institutions", result.current.form.formState)
          .error?.message,
      ).toBe("Add at least one school to this section")
    })

    it("requires school and degree on each institution", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("education")
        result.current.updateSection(0, {
          type: "education",
          title: "Education",
          institutions: [
            {
              name: "",
              degree: "",
              start_date: "",
              end_date: "",
              location: "",
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()

      const formState = result.current.form.formState
      expect(
        result.current.form.getFieldState("sections.0.institutions.0.name", formState).error
          ?.message,
      ).toBe("School is required")
      expect(
        result.current.form.getFieldState("sections.0.institutions.0.degree", formState).error
          ?.message,
      ).toBe("Degree is required")
    })

    it("requires a group title and at least one skill", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("skills")
        result.current.updateSection(0, {
          type: "skills",
          title: "Skills",
          groups: [{ title: "", items: [] }],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()

      const formState = result.current.form.formState
      expect(
        result.current.form.getFieldState("sections.0.groups.0.title", formState).error?.message,
      ).toBe("Group title is required")
      expect(
        result.current.form.getFieldState("sections.0.groups.0.items", formState).error?.message,
      ).toBe("Add at least one skill")
    })

    it("requires added bullets to be filled", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "",
              roles: [
                {
                  job_title: "Dev",
                  bullets: [
                    { type: "text", text: "" },
                    { type: "text-with-title", title: "", text: "" },
                  ],
                },
              ],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()

      const formState = result.current.form.formState
      expect(
        result.current.form.getFieldState(
          "sections.0.companies.0.roles.0.bullets.0.text",
          formState,
        ).error?.message,
      ).toBe("Bullet cannot be empty")
      expect(
        result.current.form.getFieldState(
          "sections.0.companies.0.roles.0.bullets.1.title",
          formState,
        ).error?.message,
      ).toBe("Bullet heading is required")
      expect(
        result.current.form.getFieldState(
          "sections.0.companies.0.roles.0.bullets.1.text",
          formState,
        ).error?.message,
      ).toBe("Bullet text is required")
    })

    it("blocks a role end date without a start date", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "2020-01",
              roles: [
                {
                  job_title: "Dev",
                  bullets: [],
                  end_date: "2021-01",
                },
              ],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()

      const formState = result.current.form.formState
      expect(
        result.current.form.getFieldState("sections.0.companies.0.roles.0.start_date", formState)
          .error?.message,
      ).toBe("Start date is required when an end date is set")
    })

    it("blocks a company end date before its start date", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "2022-01",
              end_date: "2020-01",
              roles: [],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()

      const formState = result.current.form.formState
      expect(
        result.current.form.getFieldState("sections.0.companies.0.end_date", formState).error
          ?.message,
      ).toBe("End date cannot be before start date")
    })

    it("blocks a role end date before its start date", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "2020-01",
              roles: [
                {
                  job_title: "Dev",
                  bullets: [],
                  start_date: "2022-01",
                  end_date: "2020-01",
                },
              ],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()

      const formState = result.current.form.formState
      expect(
        result.current.form.getFieldState("sections.0.companies.0.roles.0.end_date", formState)
          .error?.message,
      ).toBe("End date cannot be before start date")
    })

    it("allows an experience section with valid company and role dates", async () => {
      vi.mocked(createResume).mockResolvedValueOnce("ok")

      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "2020-01",
              end_date: "2024-06",
              roles: [
                {
                  job_title: "Dev",
                  bullets: [],
                  start_date: "2020-01",
                  end_date: "2022-05",
                },
                {
                  job_title: "Senior Dev",
                  bullets: [],
                  start_date: "2022-06",
                },
              ],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).toHaveBeenCalled()
      expect(mockToast.success).toHaveBeenCalled()
    })

    it("accepts saved year-only company and role dates", async () => {
      vi.mocked(createResume).mockResolvedValueOnce("ok")
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "2020",
              end_date: "2024",
              roles: [{ job_title: "Dev", bullets: [], start_date: "2020", end_date: "2022" }],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).toHaveBeenCalled()
    })

    it.each([
      ["company", "2022", "2021-12"],
      ["role", "January 2022", "2021"],
    ])("rejects an earlier end year for a %s", async (target, start, end) => {
      const { result } = renderHook(() => useCreateResumeForm())
      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: target === "company" ? start : "2020",
              end_date: target === "company" ? end : "2024",
              roles: [
                {
                  job_title: "Dev",
                  bullets: [],
                  start_date: target === "role" ? start : "2020",
                  end_date: target === "role" ? end : "2024",
                },
              ],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()
      const path =
        target === "company"
          ? "sections.0.companies.0.end_date"
          : "sections.0.companies.0.roles.0.end_date"
      expect(
        result.current.form.getFieldState(path, result.current.form.formState).error?.message,
      ).toBe("End date cannot be before start date")
    })

    it("allows a fully valid resume through", async () => {
      vi.mocked(createResume).mockResolvedValueOnce("ok")

      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("education")
        result.current.updateSection(0, {
          type: "education",
          title: "Education",
          institutions: [
            {
              name: "Uni",
              degree: "BSc",
              start_date: "",
              end_date: "",
              location: "",
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).toHaveBeenCalled()
      expect(mockToast.success).toHaveBeenCalled()
    })

    it("allows a role with no start or end date when currently working there", async () => {
      vi.mocked(createResume).mockResolvedValueOnce("ok")
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "2020-01",
              roles: [
                {
                  job_title: "Dev",
                  bullets: [],
                  end_date: undefined,
                },
              ],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).toHaveBeenCalled()
      expect(mockToast.success).toHaveBeenCalled()
    })

    it("requires a role end date when toggle is turned off", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "2020-01",
              roles: [
                {
                  job_title: "Dev",
                  bullets: [],
                  start_date: "2020-01",
                  end_date: "",
                },
              ],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()

      const formState = result.current.form.formState
      expect(
        result.current.form.getFieldState("sections.0.companies.0.roles.0.end_date", formState)
          .error?.message,
      ).toBe("End date is required")
    })

    it("requires a company end date when toggle is turned off", async () => {
      const { result } = renderHook(() => useCreateResumeForm())

      act(() => {
        result.current.form.setValue("title", "My Resume")
        result.current.addSection("experience")
        result.current.updateSection(0, {
          type: "experience",
          title: "Experience",
          companies: [
            {
              company_name: "Spotify",
              start_date: "2020-01",
              end_date: "",
              roles: [],
            },
          ],
        })
      })

      await act(async () => {
        await result.current.onSubmit()
      })

      expect(createResume).not.toHaveBeenCalled()

      const formState = result.current.form.formState
      expect(
        result.current.form.getFieldState("sections.0.companies.0.end_date", formState).error
          ?.message,
      ).toBe("End date is required")
    })
  })
})

describe("replaceKeyed", () => {
  type Keyed = { _key?: string; text: string }

  const first: Keyed = { _key: "key-a", text: "one" }
  const second: Keyed = { _key: "key-b", text: "two" }

  it("keeps the existing key when the replacement omits it", () => {
    const items = [first, second]

    const next = replaceKeyed(items, 1, { text: "changed" })

    expect(next[1]).toEqual({ _key: "key-b", text: "changed" })
  })

  it("keeps the existing key when the replacement carries a different one", () => {
    const items = [first, second]

    const next = replaceKeyed(items, 0, { _key: "stale", text: "changed" })

    expect(next[0]).toEqual({ _key: "key-a", text: "changed" })
  })

  it("never changes the key of the item at the edited index", () => {
    const items = [first, second]

    const next = replaceKeyed(items, 1, { text: "changed" })

    expect(itemKey(next[1], 1)).toBe(itemKey(items[1], 1))
    expect(itemKey(next[0], 0)).toBe(itemKey(items[0], 0))
  })

  it("leaves untouched items untouched", () => {
    const items = [first, second]

    const next = replaceKeyed(items, 0, { text: "changed" })

    expect(next[1]).toBe(second)
  })

  it("refuses to paper over an item that has no key", () => {
    const items: Keyed[] = [{ text: "orphan" }]

    expect(() => replaceKeyed(items, 0, { text: "changed" })).toThrowError(
      /Resume list item at index 0 is missing a valid _key/,
    )
  })
})

describe("itemKey", () => {
  it("returns the item's key", () => {
    expect(itemKey({ _key: "key-a" }, 0)).toBe("key-a")
  })

  it("throws in development when the key is missing", () => {
    expect(() => itemKey({ text: "no key here" }, 3)).toThrowError(
      /Resume list item at index 3 is missing a valid _key/,
    )
  })

  it("throws in development when the key is null", () => {
    expect(() => itemKey({ _key: null }, 0)).toThrowError(
      /Resume list item at index 0 is missing a valid _key/,
    )
  })

  it("throws in development when the key is an empty string", () => {
    expect(() => itemKey({ _key: "" }, 0)).toThrowError(
      /Resume list item at index 0 is missing a valid _key/,
    )
  })
})
