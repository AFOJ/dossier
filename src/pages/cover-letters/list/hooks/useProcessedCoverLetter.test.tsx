import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createCoverLetter, updateCoverLetter } from "@/db/coverLetter"
import { db } from "@/db/db"
import type { CoverLetter } from "@/db/db"
import { processCoverLetter } from "@/lib/api"
import { downloadBlob } from "@/lib/download"
import { DEFAULT_SETTINGS, upsertSettings } from "@/db/settings"
import { useProcessedCoverLetter } from "@/pages/cover-letters/list/hooks/useProcessedCoverLetter"
import { useSettings } from "@/hooks/useSettings"

const settingsHookMock = vi.hoisted(() => ({
  useSettings: vi.fn(),
  real: null as unknown as typeof import("@/hooks/useSettings").useSettings,
}))

vi.mock("@/hooks/useSettings", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useSettings")>()
  settingsHookMock.real = actual.useSettings
  settingsHookMock.useSettings.mockImplementation(actual.useSettings)
  return { useSettings: settingsHookMock.useSettings }
})

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {
    code: string
    constructor(code: string, message: string) {
      super(message)
      this.code = code
    }
  },
  processCoverLetter: vi.fn(),
}))

vi.mock("@/lib/download", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/download")>()
  return { ...actual, downloadBlob: vi.fn() }
})

const mockProcessCoverLetter = vi.mocked(processCoverLetter)

const PDF = () => new Blob(["%PDF-fake"], { type: "application/pdf" })

async function makeLetter(): Promise<CoverLetter> {
  const id = await createCoverLetter(
    {
      title: "Acme Application",
      subject: "Support Engineer",
      body: "<p>Hello</p>",
    },
    { syncProfile: false, contact: null },
  )
  return (await db.coverLetters.get(id))!
}

beforeEach(async () => {
  vi.clearAllMocks()
  settingsHookMock.useSettings.mockImplementation(settingsHookMock.real)
  await db.profiles.clear()
  await db.coverLetters.clear()
  await db.entityCache.clear()
  await db.settings.clear()

  mockProcessCoverLetter.mockImplementation(() => Promise.resolve(PDF()))
})

describe("useProcessedCoverLetter", () => {
  it("waits for stored settings before preparing a PDF", async () => {
    settingsHookMock.useSettings.mockReturnValue({ settings: DEFAULT_SETTINGS, isLoaded: false })
    const id = await createCoverLetter(
      { title: "Dated letter", body: "<p>Hello</p>", date: "2026-09-17" },
      { syncProfile: false, contact: null },
    )
    const letter = (await db.coverLetters.get(id))!
    const { result, rerender } = renderHook(() => useProcessedCoverLetter(letter))

    await result.current.download()
    expect(result.current.status).toBe("loading")
    expect(mockProcessCoverLetter).not.toHaveBeenCalled()
    expect(downloadBlob).not.toHaveBeenCalled()

    settingsHookMock.useSettings.mockReturnValue({
      settings: {
        ...DEFAULT_SETTINGS,
        documents: { ...DEFAULT_SETTINGS.documents, coverLetterDateFormat: "short" },
      },
      isLoaded: true,
    })
    rerender()

    await waitFor(() => expect(result.current.status).toBe("ready"))
    expect(mockProcessCoverLetter).toHaveBeenCalledTimes(1)
    expect(mockProcessCoverLetter.mock.calls[0][0].date).toBe("17 Sep 2026")
  })

  it("processes the letter on mount and exposes a preview URL", async () => {
    const letter = await makeLetter()

    const { result } = renderHook(() => useProcessedCoverLetter(letter))

    expect(result.current.status).toBe("loading")

    await waitFor(() => {
      expect(result.current.status).toBe("ready")
    })

    expect(mockProcessCoverLetter).toHaveBeenCalledTimes(1)
    expect(result.current.url).toMatch(/^blob:/)
    expect(result.current.processedAt).toBeInstanceOf(Date)
  })

  it("sends the full letter content (including body) in the payload", async () => {
    const letter = await makeLetter()

    renderHook(() => useProcessedCoverLetter(letter))
    await waitFor(() => expect(mockProcessCoverLetter).toHaveBeenCalledTimes(1))

    const payload = mockProcessCoverLetter.mock.calls[0][0]
    expect(payload).toMatchObject({
      title: letter.title,
      subject: letter.subject,
      body: letter.body,
    })
  })

  it("serves subsequent mounts from the cache without refetching", async () => {
    const letter = await makeLetter()

    const first = renderHook(() => useProcessedCoverLetter(letter))
    await waitFor(() => expect(first.result.current.status).toBe("ready"))
    first.unmount()

    const second = renderHook(() => useProcessedCoverLetter(letter))
    await waitFor(() => expect(second.result.current.status).toBe("ready"))

    expect(mockProcessCoverLetter).toHaveBeenCalledTimes(1)
  }, 20_000)

  it("discards an in-flight result when the letter changes and refetches", async () => {
    const firstLetter = await makeLetter()
    let release!: (blob: Blob) => void
    const gate = new Promise<Blob>((resolve) => {
      release = resolve
    })
    mockProcessCoverLetter.mockReturnValueOnce(gate)

    const { result, rerender } = renderHook(
      ({ letter }: { letter: CoverLetter }) => useProcessedCoverLetter(letter),
      { initialProps: { letter: firstLetter } },
    )

    expect(result.current.status).toBe("loading")
    await waitFor(() => expect(mockProcessCoverLetter).toHaveBeenCalledTimes(1))

    const secondLetter = await makeLetter()
    mockProcessCoverLetter.mockResolvedValueOnce(PDF())
    rerender({ letter: secondLetter })

    release(PDF())

    await waitFor(() => expect(result.current.status).toBe("ready"))
    expect(mockProcessCoverLetter).toHaveBeenCalledTimes(2)
    expect(mockProcessCoverLetter.mock.calls[0][0].title).toBe(firstLetter.title)
    expect(mockProcessCoverLetter.mock.calls[1][0].title).toBe(secondLetter.title)
  }, 20_000)

  it("refetches when the cached copy has expired", async () => {
    const { CACHE_TTL_MS } = await import("@/db/entityCache")
    const letter = await makeLetter()

    // Seed an already-expired cache entry.
    await db.entityCache.put({
      id: `coverLetter:${letter.id!}`,
      entityType: "coverLetter",
      entityId: letter.id!,
      data: await PDF().arrayBuffer(),
      contentType: "application/pdf",
      processedAt: new Date(Date.now() - CACHE_TTL_MS - 5_000),
      expiresAt: new Date(Date.now() - 1_000),
    })

    const { result } = renderHook(() => useProcessedCoverLetter(letter))

    await waitFor(() => expect(result.current.status).toBe("ready"))
    expect(mockProcessCoverLetter).toHaveBeenCalledTimes(1)
  }, 20_000)

  it("refetches after the letter is updated (cache invalidated)", async () => {
    const letter = await makeLetter()

    const first = renderHook(() => useProcessedCoverLetter(letter))
    await waitFor(() => expect(first.result.current.status).toBe("ready"))
    first.unmount()

    await updateCoverLetter(letter.id!, { body: "<p>Updated</p>" })
    const updated = (await db.coverLetters.get(letter.id!))!

    const second = renderHook(() => useProcessedCoverLetter(updated))
    await waitFor(() => expect(second.result.current.status).toBe("ready"))

    expect(mockProcessCoverLetter).toHaveBeenCalledTimes(2)
  }, 20_000)

  it("refreshes an open preview when the letter date format changes", async () => {
    const letter = await makeLetter()
    const { result } = renderHook(() => useProcessedCoverLetter(letter))
    await waitFor(() => expect(result.current.status).toBe("ready"))

    await upsertSettings({ documents: { coverLetterDateFormat: "short" } })

    await waitFor(() => expect(mockProcessCoverLetter).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.status).toBe("ready"))
  }, 20_000)

  it("retries a stale failure with the current format", async () => {
    const id = await createCoverLetter(
      { title: "Dated letter", body: "<p>Hello</p>", date: "2026-09-17" },
      { syncProfile: false, contact: null },
    )
    const letter = (await db.coverLetters.get(id))!
    let rejectFirst!: (error: Error) => void
    mockProcessCoverLetter.mockReturnValueOnce(
      new Promise<Blob>((_, reject) => {
        rejectFirst = reject
      }),
    )

    const { result } = renderHook(() => ({
      preview: useProcessedCoverLetter(letter),
      settings: useSettings().settings,
    }))
    await waitFor(() => expect(mockProcessCoverLetter).toHaveBeenCalledTimes(1))
    await upsertSettings({ documents: { coverLetterDateFormat: "short" } })
    await waitFor(() =>
      expect(result.current.settings.documents.coverLetterDateFormat).toBe("short"),
    )

    rejectFirst(new Error("Old format failed"))
    await waitFor(() => expect(result.current.preview.status).toBe("ready"))
    expect(result.current.preview.error).toBeUndefined()
    expect(mockProcessCoverLetter).toHaveBeenCalledTimes(2)
    expect(mockProcessCoverLetter.mock.calls[0][0].date).toBe("17 September 2026")
    expect(mockProcessCoverLetter.mock.calls[1][0].date).toBe("17 Sep 2026")
    expect((await db.entityCache.get(`coverLetter:${letter.id!}`))?.formatKey).toBe(
      "cover-letter:v2:short",
    )
  }, 20_000)

  it("does not export an old PDF after a failed format refresh, then exports a successful retry", async () => {
    const letter = await makeLetter()
    const { result } = renderHook(() => useProcessedCoverLetter(letter))
    await waitFor(() => expect(result.current.status).toBe("ready"))

    mockProcessCoverLetter.mockRejectedValueOnce(new Error("Refresh failed"))
    await upsertSettings({ documents: { coverLetterDateFormat: "short" } })
    await waitFor(() => expect(result.current.status).toBe("error"))

    mockProcessCoverLetter.mockRejectedValueOnce(new Error("Retry failed"))
    await result.current.download()
    expect(result.current.error?.code).toBe("PREPARATION_ERROR")
    expect(downloadBlob).not.toHaveBeenCalled()

    const freshPdf = new Blob(["fresh"], { type: "application/pdf" })
    mockProcessCoverLetter.mockResolvedValueOnce(freshPdf)
    await result.current.download()
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(String), freshPdf)
  }, 20_000)

  it("reports errors from processing and recovers via retry", async () => {
    mockProcessCoverLetter.mockRejectedValueOnce(
      new Error("Something went wrong while preparing the cover letter."),
    )

    const letter = await makeLetter()
    const { result } = renderHook(() => useProcessedCoverLetter(letter))

    await waitFor(() => expect(result.current.status).toBe("error"))
    expect(result.current.error?.message).toContain("Something went wrong")
    expect(result.current.error?.code).toBe("PREPARATION_ERROR")

    // Retry (same path as the download action) recovers.
    mockProcessCoverLetter.mockResolvedValueOnce(PDF())
    await result.current.download()

    await waitFor(() => expect(result.current.status).toBe("ready"))
    expect(mockProcessCoverLetter).toHaveBeenCalledTimes(2)
  }, 20_000)

  it("names the PDF download from the cover letter filename format", async () => {
    const letter = await makeLetter()
    const { result } = renderHook(() => useProcessedCoverLetter(letter))
    await waitFor(() => expect(result.current.status).toBe("ready"))

    await result.current.download()

    expect(vi.mocked(downloadBlob)).toHaveBeenCalledWith(
      "acme-application-cover-letter.pdf",
      expect.any(Blob),
    )
  }, 20_000)

  it("ignores the resume format when naming cover letter PDFs", async () => {
    await upsertSettings({
      exports: {
        defaultResumePdfFilenameFormat: "{title}-CV.pdf",
        defaultCoverLetterPdfFilenameFormat: "{title}-CL.pdf",
      },
    })
    try {
      const letter = await makeLetter()
      const { result } = renderHook(() => useProcessedCoverLetter(letter))
      await waitFor(() => expect(result.current.status).toBe("ready"))

      await result.current.download()

      expect(vi.mocked(downloadBlob)).toHaveBeenCalledWith(
        "acme-application-CL.pdf",
        expect.any(Blob),
      )
    } finally {
      await db.settings.clear()
    }
  }, 20_000)

  it("uses the shared format when the pattern is shared", async () => {
    await upsertSettings({
      exports: { pdfFilenamePattern: "shared", defaultPdfFilenameFormat: "{kind}-{title}.pdf" },
    })
    try {
      const letter = await makeLetter()
      const { result } = renderHook(() => useProcessedCoverLetter(letter))
      await waitFor(() => expect(result.current.status).toBe("ready"))

      await result.current.download()

      expect(vi.mocked(downloadBlob)).toHaveBeenCalledWith(
        "cover-letter-acme-application.pdf",
        expect.any(Blob),
      )
    } finally {
      await db.settings.clear()
    }
  }, 20_000)
})
