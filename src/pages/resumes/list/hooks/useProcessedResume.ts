import { useCallback, useEffect, useRef, useState } from "react"
import type { Resume } from "@/db/db"
import { ApiError } from "@/lib/api"
import { downloadBlob, getPdfFilenameWithSettings } from "@/lib/download"
import { ensureProcessedResume } from "@/lib/processedResume"
import { useSettings } from "@/hooks/useSettings"

export type ProcessedResumeStatus = "loading" | "ready" | "error"

export interface UseProcessedResumeResult {
  status: ProcessedResumeStatus
  /** Object URL of the processed PDF for the live preview. */
  url: string | undefined
  /** When the displayed PDF was rendered (cache hit or fresh). */
  processedAt: Date | undefined
  error: ApiError | undefined
  isDownloading: boolean
  download: () => Promise<void>
}

/**
 * Thin state machine around ensureProcessedResume: resolves the resume's
 * PDF on mount (cache-first), exposes a preview object URL, and offers a
 * download of the same blob. Concurrent calls share one in-flight request.
 */
export function useProcessedResume(resume: Resume): UseProcessedResumeResult {
  const resumeId = resume.id
  const resumeUpdatedAt = resume.updatedAt
  const resumeTitle = resume.title

  const [status, setStatus] = useState<ProcessedResumeStatus>("loading")
  const [url, setUrl] = useState<string | undefined>(undefined)
  const [processedAt, setProcessedAt] = useState<Date | undefined>(undefined)
  const [error, setError] = useState<ApiError | undefined>(undefined)
  const [isDownloading, setIsDownloading] = useState(false)

  const { settings, isLoaded } = useSettings()
  const dateFormat = settings.documents.resumeDateFormat

  const urlRef = useRef<string | undefined>(undefined)
  const inFlightRef = useRef<Promise<Blob | undefined> | undefined>(undefined)

  const resumeRef = useRef(resume)
  const dateFormatRef = useRef(dateFormat)

  useEffect(() => {
    dateFormatRef.current = dateFormat
  }, [dateFormat])

  useEffect(() => {
    return () => {
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current)
      }
    }
  }, [])

  const load = useCallback<() => Promise<Blob | undefined>>(() => {
    if (!isLoaded) return Promise.resolve(undefined)
    if (inFlightRef.current) {
      return inFlightRef.current
    }

    async function fetch(): Promise<Blob | undefined> {
      for (;;) {
        const requested = resumeRef.current
        const requestedDateFormat = dateFormatRef.current
        const isStale = () => {
          const current = resumeRef.current
          return (
            current.id !== requested.id ||
            current.updatedAt.getTime() !== requested.updatedAt.getTime() ||
            dateFormatRef.current !== requestedDateFormat
          )
        }

        setStatus("loading")
        setError(undefined)
        try {
          const { blob, processedAt } = await ensureProcessedResume(requested, requestedDateFormat)

          if (isStale()) continue
          if (urlRef.current) {
            URL.revokeObjectURL(urlRef.current)
          }

          urlRef.current = URL.createObjectURL(blob)
          setUrl(urlRef.current)
          setProcessedAt(processedAt)
          setStatus("ready")
          return blob
        } catch (cause) {
          if (isStale()) continue
          setStatus("error")
          setError(
            cause instanceof ApiError
              ? cause
              : new ApiError(
                  "PREPARATION_ERROR",
                  "Something went wrong while preparing the PDF. Please try again.",
                  [],
                ),
          )
          return undefined
        }
      }
    }

    const promise = fetch().finally(() => {
      if (inFlightRef.current === promise) inFlightRef.current = undefined
    })
    inFlightRef.current = promise
    return promise
  }, [isLoaded])

  // Re-run when the resume's meaningful identity changes (e.g. after an
  // edit bumps updatedAt) — ensureProcessedResume then sees an invalidated
  // cache entry and refetches. The ref is synced here rather than on every
  // render because loads only ever happen inside this effect.
  useEffect(() => {
    resumeRef.current = resume
    if (isLoaded) void load()
    // `resume` is deliberately not a dependency: object identity changes on
    // every parent render, while (resumeId, resumeUpdatedAt) capture any
    // real content change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, resumeId, resumeUpdatedAt, dateFormat, isLoaded])

  const download = useCallback(async () => {
    setIsDownloading(true)
    try {
      const blob = await load()
      if (blob) downloadBlob(getPdfFilenameWithSettings("resume", resumeTitle, settings), blob)
    } finally {
      setIsDownloading(false)
    }
  }, [load, resumeTitle, settings])

  return {
    status,
    url,
    processedAt,
    error,
    isDownloading,
    download,
  }
}
