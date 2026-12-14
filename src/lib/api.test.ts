import { afterEach, describe, expect, it, vi } from "vitest"
import {
  ApiError,
  formatApiError,
  getErrorFeedback,
  getPreviewErrorDisplay,
  processResume,
} from "@/lib/api"

function mockFetchOnce(impl: () => Promise<unknown>) {
  const fetchMock = vi.fn(impl)
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("processResume", () => {
  it("posts the JSON payload and returns the PDF blob", async () => {
    const blob = new Blob(["pdf"], { type: "application/pdf" })
    const fetchMock = mockFetchOnce(async () => ({
      ok: true,
      blob: () => Promise.resolve(blob),
    }))

    const result = await processResume({
      title: "Frontend Engineer",
      sections: [],
    })

    expect(result).toBe(blob)
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/").replace(
      /\/+$/,
      "",
    )
    expect(fetchMock).toHaveBeenCalledWith(
      `${baseUrl}/api/resumes/process`,
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Frontend Engineer", sections: [] }),
      }),
    )
  })

  it("throws a validation error with field paths on 400", async () => {
    mockFetchOnce(async () => ({
      ok: false,
      status: 400,
      json: () =>
        Promise.resolve({
          error: {
            code: "VALIDATION_ERROR",
            message: "A server supplied message",
            details: [{ path: "/sections/0/text", message: "must match pattern" }],
          },
        }),
    }))

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe("VALIDATION_ERROR")
    expect(error.message).toBe("Some document fields are invalid. Review them and try again.")
    expect(error.details).toEqual([{ path: "/sections/0/text", message: "must match pattern" }])
  })

  it("hides compiler output returned by an older backend", async () => {
    mockFetchOnce(async () => ({
      ok: false,
      status: 422,
      json: () =>
        Promise.resolve({
          error: {
            code: "COMPILE_ERROR",
            message: "tectonic exited with an error",
            details: ["/tmp/dossier-private: ! Undefined control sequence."],
          },
        }),
    }))

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe("COMPILE_ERROR")
    expect(error.message).toBe("Could not generate the PDF. Please try again.")
    expect(error.details).toEqual([])
  })

  it("uses the busy code to show a retry message", async () => {
    mockFetchOnce(async () => ({
      ok: false,
      status: 503,
      json: () => Promise.resolve({ error: { code: "COMPILE_BUSY", message: "Queue details" } }),
    }))

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error.code).toBe("COMPILE_BUSY")
    expect(error.message).toBe("PDF generation is busy. Please try again shortly.")
    expect(error.details).toEqual([])
  })

  it("uses the size-limit code to show a useful message", async () => {
    mockFetchOnce(async () => ({
      ok: false,
      status: 413,
      json: () =>
        Promise.resolve({
          error: { code: "REQUEST_TOO_LARGE", message: "Kestrel request size limit exceeded" },
        }),
    }))

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error.code).toBe("REQUEST_TOO_LARGE")
    expect(error.message).toBe(
      "This document is too large to process. Please shorten it and try again.",
    )
    expect(error.details).toEqual([])
  })

  it("accepts the known calendar-date validation detail", async () => {
    mockFetchOnce(async () => ({
      ok: false,
      status: 400,
      json: () =>
        Promise.resolve({
          error: {
            code: "VALIDATION_ERROR",
            details: [{ path: "/date", message: "must be a real calendar date" }],
          },
        }),
    }))

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error.details).toEqual([{ path: "/date", message: "must be a real calendar date" }])
  })

  it("rejects unexpected validation detail text", async () => {
    mockFetchOnce(async () => ({
      ok: false,
      status: 400,
      json: () =>
        Promise.resolve({
          error: {
            code: "VALIDATION_ERROR",
            message: "Raw server text",
            details: [{ path: "/title", message: "Raw server text" }],
          },
        }),
    }))

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error.details).toEqual([])
    expect(getErrorFeedback(error)).toEqual([
      "Some document fields are invalid. Review them and try again.",
    ])
  })

  it("falls back to an internal error when the body is not the envelope", async () => {
    mockFetchOnce(async () => ({
      ok: false,
      status: 502,
      json: () => Promise.reject(new SyntaxError("Unexpected token")),
    }))

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe("INTERNAL_ERROR")
    expect(error.details).toEqual([])
  })

  it("falls back to an internal error for a null response body", async () => {
    mockFetchOnce(async () => ({
      ok: false,
      status: 500,
      json: () => Promise.resolve(null),
    }))

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error.code).toBe("INTERNAL_ERROR")
    expect(error.message).toBe("Something went wrong on the server. Please try again.")
  })

  it("wraps network failures in a NETWORK_ERROR", async () => {
    mockFetchOnce(async () => {
      throw new TypeError("Failed to fetch")
    })

    const error = await processResume({ title: "x", sections: [] }).catch((cause) => cause)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe("NETWORK_ERROR")
  })
})

describe("getErrorFeedback", () => {
  it("surfaces leaf paths and drops oneOf cascade noise", () => {
    const error = new ApiError("VALIDATION_ERROR", "Invalid request", [
      { path: "/sections/2", message: "must have required property 'text'" },
      { path: "/sections/2", message: "must NOT have additional properties" },
      { path: "/sections/2/type", message: "must be equal to constant" },
      {
        path: "/sections/2/institutions/0/start_date",
        message: 'must match pattern "\\S"',
      },
      {
        path: "/sections/2/institutions/0/location",
        message: 'must match pattern "\\S"',
      },
      { path: "/sections/2", message: "must match exactly one schema in oneOf" },
    ])

    expect(getErrorFeedback(error)).toEqual([
      '/sections/2/institutions/0/start_date: must match pattern "\\S"',
      '/sections/2/institutions/0/location: must match pattern "\\S"',
    ])
  })

  it("caps the number of lines shown", () => {
    const details = Array.from({ length: 8 }, (_, i) => ({
      path: `/sections/${i}/text`,
      message: "too_small",
    }))
    const error = new ApiError("VALIDATION_ERROR", "Invalid request", details)

    expect(getErrorFeedback(error)).toHaveLength(5)
  })

  it("hides LaTeX log excerpts for compile errors", () => {
    const error = new ApiError("COMPILE_ERROR", "Compilation failed", [
      "! Undefined control sequence.\nl.42 \\foo",
    ])

    expect(getErrorFeedback(error)).toEqual(["Could not generate the PDF. Please try again."])
  })

  it("falls back to the message when there are no details", () => {
    const error = new ApiError("NETWORK_ERROR", "No connection", [])

    expect(getErrorFeedback(error)).toEqual([
      "Could not reach the server. Check your connection and try again.",
    ])
  })
})

describe("getPreviewErrorDisplay", () => {
  it("uses a fallback heading when the feedback repeats the message", () => {
    const error = new ApiError("COMPILE_ERROR", "Could not generate the PDF. Please try again.", [])

    expect(getPreviewErrorDisplay(error)).toEqual({
      heading: "Could not prepare preview",
      feedback: ["Could not generate the PDF. Please try again."],
    })
  })

  it("keeps the message as heading when field details add information", () => {
    const error = new ApiError(
      "VALIDATION_ERROR",
      "Some document fields are invalid. Review them and try again.",
      [{ path: "/sections/0/start_date", message: "must match pattern" }],
    )

    expect(getPreviewErrorDisplay(error)).toEqual({
      heading: "Some document fields are invalid. Review them and try again.",
      feedback: ["/sections/0/start_date: must match pattern"],
    })
  })
})

describe("formatApiError", () => {
  it("appends the first object detail as path and message", () => {
    const error = new ApiError("VALIDATION_ERROR", "Invalid request", [
      { path: "/title", message: "required" },
    ])

    expect(formatApiError(error)).toBe(
      "Some document fields are invalid. Review them and try again. (/title: required)",
    )
  })

  it("hides compiler details", () => {
    const error = new ApiError("COMPILE_ERROR", "Compilation failed", ["! LaTeX Error"])

    expect(formatApiError(error)).toBe("Could not generate the PDF. Please try again.")
  })

  it("uses just the message when there are no details", () => {
    const error = new ApiError("NETWORK_ERROR", "No connection", [])

    expect(formatApiError(error)).toBe(
      "Could not reach the server. Check your connection and try again.",
    )
  })
})
