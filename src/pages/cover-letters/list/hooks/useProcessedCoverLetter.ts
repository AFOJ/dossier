import { useCallback, useEffect, useRef, useState } from "react"
import type { CoverLetter } from "@/db/db"
import { ApiError } from "@/lib/api"
import { downloadBlob, getPdfFilenameWithSettings } from "@/lib/download"
import { ensureProcessedCoverLetter } from "@/lib/processedCoverLetter"
import { useSettings } from "@/hooks/useSettings"

export type ProcessedCoverLetterStatus = "loading" | "ready" | "error"

export interface UseProcessedCoverLetterResult {
  status: ProcessedCoverLetterStatus
  url: string | undefined
  processedAt: Date | undefined
  error: ApiError | undefined
  isDownloading: boolean
  download: () => Promise<void>
}

export function useProcessedCoverLetter(letter: CoverLetter): UseProcessedCoverLetterResult {
  const { id: letterId, updatedAt: letterUpdatedAt, title: letterTitle } = letter

  const [status, setStatus] = useState<ProcessedCoverLetterStatus>("loading")
  const [url, setUrl] = useState<string | undefined>(undefined)
  const [processedAt, setProcessedAt] = useState<Date | undefined>(undefined)
  const [error, setError] = useState<ApiError | undefined>(undefined)
  const [isDownloading, setIsDownloading] = useState(false)

  const { settings, isLoaded } = useSettings()
  const dateFormat = settings.documents.coverLetterDateFormat

  const urlRef = useRef<string | undefined>(undefined)
  const inFlightRef = useRef<Promise<Blob | undefined> | undefined>(undefined)
  const letterRef = useRef(letter)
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
        const requested = letterRef.current
        const requestedDateFormat = dateFormatRef.current
        const isStale = () => {
          const current = letterRef.current
          return (
            current.id !== requested.id ||
            current.updatedAt.getTime() !== requested.updatedAt.getTime() ||
            dateFormatRef.current !== requestedDateFormat
          )
        }

        setStatus("loading")
        setError(undefined)
        try {
          const { blob, processedAt } = await ensureProcessedCoverLetter(
            requested,
            requestedDateFormat,
          )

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

  useEffect(() => {
    letterRef.current = letter
    if (isLoaded) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, letterId, letterUpdatedAt, dateFormat, isLoaded])

  const download = useCallback(async () => {
    setIsDownloading(true)
    try {
      const blob = await load()
      if (blob)
        downloadBlob(getPdfFilenameWithSettings("cover-letter", letterTitle, settings), blob)
    } finally {
      setIsDownloading(false)
    }
  }, [load, letterTitle, settings])

  return {
    status,
    url,
    processedAt,
    error,
    isDownloading,
    download,
  }
}
