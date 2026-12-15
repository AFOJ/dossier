import { describe, it, expect, beforeEach } from "vitest"
import type { Resume } from "@/db/db"
import { upsertProfile } from "@/db/profile"
import { db } from "@/db/db"
import { toResumePayload } from "@/lib/resumePayload"
import { upsertSettings } from "@/db/settings"

function makeResume(overrides: Partial<Resume> = {}): Resume {
  return {
    id: "resume-1",
    title: "  Frontend Engineer  ",
    sections: [{ type: "paragraph", title: "Summary", text: "Summary" }],
    tagIds: [],
    contact: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02"),
    syncProfile: true,
    ...overrides,
  }
}

beforeEach(async () => {
  await db.profiles.clear()
  await db.settings.clear()
})

describe("toResumePayload", () => {
  it("spaces a stored international phone number for the PDF", async () => {
    const payload = await toResumePayload(
      makeResume({
        syncProfile: false,
        contact: {
          full_name: "Jane Doe",
          role: null,
          email: null,
          phone: "+447700900123",
          location: null,
          links: [],
        },
      }),
    )
    expect(payload.contact?.phone).toBe("+44 7700 900123")
  })

  it("uses education's own date format without losing the saved month", async () => {
    await upsertSettings({ documents: { resumeDateFormat: "short" } })
    const resume = makeResume({
      sections: [
        {
          type: "education",
          title: "Education",
          date_format: "year",
          institutions: [
            {
              name: "School",
              degree: "Degree",
              location: "",
              start_date: "2020-05",
              end_date: "2024-06",
            },
          ],
        },
        {
          type: "projects",
          title: "Projects",
          projects: [{ name: "Project", technologies: [], bullets: [], start_date: "2020-09" }],
        },
      ],
    })
    const payload = await toResumePayload(resume)
    expect(payload.sections[0]).toMatchObject({
      institutions: [{ start_date: "2020", end_date: "2024" }],
    })
    expect(payload.sections[1]).toMatchObject({ projects: [{ start_date: "Sep 2020" }] })
    expect(resume.sections[0]).toMatchObject({ institutions: [{ start_date: "2020-05" }] })
  })
  it("strips local-only fields and trims the title", async () => {
    const payload = await toResumePayload(makeResume())

    expect(payload).toEqual({
      title: "Frontend Engineer",
      sections: [{ type: "paragraph", title: "Summary", text: "Summary" }],
    })
  })

  it("omits tag metadata from the rendering payload", async () => {
    const payload = await toResumePayload(makeResume({ tagIds: [1] }))

    expect(payload).not.toHaveProperty("tagIds")
    expect(payload).not.toHaveProperty("tags")
  })

  it("omits contact when there is nothing to resolve it from", async () => {
    const payload = await toResumePayload(makeResume({ contact: null }))

    expect(JSON.parse(JSON.stringify(payload)).contact).toBeUndefined()
  })

  it("uses the current profile as the contact when profile sync is on", async () => {
    await upsertProfile({
      full_name: "Ada Lovelace",
      role: "Engineer",
      email: null,
      phone: null,
      location: null,
      links: [{ label: "GitHub", url: "https://github.com/ada" }],
    })

    const payload = await toResumePayload(
      makeResume({
        syncProfile: true,
        contact: {
          full_name: "Frozen Name",
          role: null,
          email: null,
          phone: null,
          location: null,
          links: [],
        },
      }),
    )

    expect(payload.contact).toEqual({
      full_name: "Ada Lovelace",
      role: "Engineer",
      links: [{ label: "GitHub", url: "https://github.com/ada" }],
    })
  })

  it("uses the stored contact when profile sync is off", async () => {
    await upsertProfile({
      full_name: "Live Profile",
      role: null,
      email: null,
      phone: null,
      location: null,
      links: [],
    })

    const payload = await toResumePayload(
      makeResume({
        syncProfile: false,
        contact: {
          full_name: "Frozen Name",
          role: null,
          email: null,
          phone: null,
          location: null,
          links: [],
        },
      }),
    )

    expect(payload.contact).toEqual({ full_name: "Frozen Name" })
  })

  it("drops empty optional contact fields and blank links", async () => {
    const payload = await toResumePayload(
      makeResume({
        syncProfile: false,
        contact: {
          full_name: " Ada Lovelace ",
          role: "",
          email: "ada@example.com",
          phone: "   ",
          location: "London",
          links: [
            { label: "GitHub", url: "https://github.com/ada" },
            { label: "", url: "https://example.com" },
            { label: "Site", url: "" },
          ],
        },
      }),
    )

    expect(payload.contact).toEqual({
      full_name: "Ada Lovelace",
      email: "ada@example.com",
      location: "London",
      links: [{ label: "GitHub", url: "https://github.com/ada" }],
    })
  })

  it("preserves a section title provided at runtime", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          { type: "paragraph", title: "About me", text: "Hello" },
        ] as unknown as Resume["sections"],
      }),
    )

    expect(payload.sections[0]).toEqual({
      type: "paragraph",
      title: "About me",
      text: "Hello",
    })
  })

  it("omits empty required-in-local-model institution fields", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "education",
            title: "Education",
            institutions: [
              {
                name: "Uni of Lagos",
                degree: "BSc Computer Science",
                grade: "",
                start_date: "",
                end_date: "",
                location: "",
              },
            ],
          },
        ],
      }),
    )

    const section = payload.sections[0] as Extract<
      (typeof payload.sections)[number],
      { type: "education" }
    >

    // Empty strings must not reach the backend; optional fields are omitted.
    expect(JSON.parse(JSON.stringify(section))).toEqual({
      type: "education",
      title: "Education",
      institutions: [
        {
          name: "Uni of Lagos",
          degree: "BSc Computer Science",
        },
      ],
    })
  })

  it("drops blank skill items and groups left without items", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "skills",
            title: "Skills",
            groups: [
              { title: "Languages", items: [" TypeScript ", "", "Rust"] },
              { title: "Empty group", items: ["", "   "] },
            ],
          },
        ],
      }),
    )

    expect(payload.sections[0]).toEqual({
      type: "skills",
      title: "Skills",
      groups: [{ title: "Languages", items: ["TypeScript", "Rust"] }],
    })
  })

  it("normalises experience companies to the backend contract", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "experience",
            title: "Experience",
            companies: [
              {
                company_name: " Acme ",
                company_website: "  ",
                start_date: "2020-01",
                roles: [
                  {
                    job_title: "Engineer",
                    employment_type: "",
                    location: undefined,
                    bullets: [
                      { type: "text", text: "Did things" },
                      {
                        type: "text-with-title",
                        title: "Scope",
                        text: "Owned X",
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )

    const company = (
      payload.sections[0] as Extract<(typeof payload.sections)[number], { type: "experience" }>
    ).companies[0]

    expect(company.company_name).toBe("Acme")
    // Empty optionals are omitted; missing end date becomes null.
    expect(JSON.parse(JSON.stringify(company))).toEqual({
      company_name: "Acme",
      start_date: "January 2020",
      end_date: "Present",
      roles: [
        {
          job_title: "Engineer",
          bullets: [
            { type: "text", text: "Did things" },
            { type: "text-with-title", title: "Scope", text: "Owned X" },
          ],
        },
      ],
    })
    expect(company.end_date).toBe("Present")
  })

  it("keeps an existing company end_date value", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "experience",
            title: "Experience",
            companies: [
              {
                company_name: "Acme",
                start_date: "2020-01",
                end_date: "2022-06",
                roles: [],
              },
            ],
          },
        ],
      }),
    )

    const section = payload.sections[0] as Extract<
      (typeof payload.sections)[number],
      { type: "experience" }
    >

    expect(section.companies[0].end_date).toBe("June 2022")
  })

  it("sets role end_date to Present when start_date is present and end_date is undefined", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "experience",
            title: "Experience",
            companies: [
              {
                company_name: "Acme",
                start_date: "2020-01",
                roles: [
                  {
                    job_title: "Engineer",
                    start_date: "2020-01",
                    bullets: [{ type: "text", text: "Did things" }],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )

    const company = (
      payload.sections[0] as Extract<(typeof payload.sections)[number], { type: "experience" }>
    ).companies[0]

    expect(company.roles[0].end_date).toBe("Present")
  })

  it("does not set end_date to Present when start_date is missing", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "experience",
            title: "Experience",
            companies: [
              {
                company_name: "Acme",
                start_date: "2020-01",
                roles: [
                  {
                    job_title: "Engineer",
                    bullets: [{ type: "text", text: "Did things" }],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )

    const company = (
      payload.sections[0] as Extract<(typeof payload.sections)[number], { type: "experience" }>
    ).companies[0]

    expect(company.roles[0].end_date).toBeUndefined()
  })

  it("sets company end_date to Present when end_date is undefined and start_date is present", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "experience",
            title: "Experience",
            companies: [
              {
                company_name: "Acme",
                start_date: "2020-01",
                roles: [],
              },
            ],
          },
        ],
      }),
    )

    const company = (
      payload.sections[0] as Extract<(typeof payload.sections)[number], { type: "experience" }>
    ).companies[0]

    expect(company.end_date).toBe("Present")
  })

  it("does not set company end_date to Present when start_date is missing", async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "experience",
            title: "Experience",
            companies: [
              {
                company_name: "Acme",
                start_date: "",
                end_date: undefined,
                roles: [],
              },
            ],
          },
        ],
      }),
    )

    const company = (
      payload.sections[0] as Extract<(typeof payload.sections)[number], { type: "experience" }>
    ).companies[0]

    expect(company.end_date).toBeNull()
  })

  it('formats dates as "Month YYYY"', async () => {
    const payload = await toResumePayload(
      makeResume({
        sections: [
          {
            type: "experience",
            title: "Experience",
            companies: [
              {
                company_name: "Acme",
                start_date: "2020-01",
                end_date: "2024-06",
                roles: [
                  {
                    job_title: "Engineer",
                    start_date: "2021-03",
                    end_date: "2022-05",
                    bullets: [{ type: "text", text: "Did things" }],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )

    const company = (
      payload.sections[0] as Extract<(typeof payload.sections)[number], { type: "experience" }>
    ).companies[0]

    expect(company.start_date).toBe("January 2020")
    expect(company.end_date).toBe("June 2024")
    expect(company.roles[0].start_date).toBe("March 2021")
    expect(company.roles[0].end_date).toBe("May 2022")
  })
})
