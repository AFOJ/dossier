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

  const { settings } = useSettings()
  const dateFormat = settings.documents.resumeDateFormat

  const blobRef = useRef<Blob | undefined>(undefined)
  const urlRef = useRef<string | undefined>(undefined)
  const inFlightRef = useRef<Promise<void> | undefined>(undefined)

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

  const load = useCallback<() => Promise<void> | undefined>(() => {
    if (inFlightRef.current) {
      return inFlightRef.current
    }

    async function fetch(): Promise<void> {
      let isStale = false
      try {
        setError(undefined)

        const requested = resumeRef.current
        const requestedDateFormat = dateFormatRef.current
        const { blob, processedAt } = await ensureProcessedResume(requested)

        // The active resume changed while the PDF was generating (e.g. an
        // edit landed mid-flight): discard the stale result and refetch.
        const current = resumeRef.current
        isStale =
          current.id !== requested.id ||
          current.updatedAt.getTime() !== requested.updatedAt.getTime()
        isStale = isStale || dateFormatRef.current !== requestedDateFormat

        if (!isStale) {
          if (urlRef.current) {
            URL.revokeObjectURL(urlRef.current)
          }

          blobRef.current = blob
          urlRef.current = URL.createObjectURL(blob)
          setUrl(urlRef.current)
          setProcessedAt(processedAt)
          setStatus("ready")
        }
      } catch (cause) {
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
      }

      inFlightRef.current = undefined
      if (isStale) {
        return fetch()
      }
    }

    const promise = fetch()
    inFlightRef.current = promise
    return promise
  }, [])

  // Re-run when the resume's meaningful identity changes (e.g. after an
  // edit bumps updatedAt) — ensureProcessedResume then sees an invalidated
  // cache entry and refetches. The ref is synced here rather than on every
  // render because loads only ever happen inside this effect.
  useEffect(() => {
    resumeRef.current = resume
    void load()
    // `resume` is deliberately not a dependency: object identity changes on
    // every parent render, while (resumeId, resumeUpdatedAt) capture any
    // real content change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, resumeId, resumeUpdatedAt, dateFormat])

  const download = useCallback(async () => {
    setIsDownloading(true)
    try {
      await load()

      if (!blobRef.current) {
        throw new ApiError("INTERNAL_ERROR", "The processed resume is not available yet.", [])
      }

      downloadBlob(getPdfFilenameWithSettings("resume", resumeTitle, settings), blobRef.current)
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
