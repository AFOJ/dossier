import type { Resume } from "@/db/db"
import { db } from "@/db/db"
import { entryToBlob, getValidProcessedEntity, saveProcessedEntity } from "@/db/entityCache"
import { processResume } from "@/lib/api"
import { toResumePayload } from "@/lib/resumePayload"
import { getSettings } from "@/db/settings"
import type { ResumeDateFormat } from "@/lib/documentDates"

export interface ProcessedResume {
  blob: Blob
  processedAt: Date
}

export async function ensureProcessedResume(
  resume: Resume,
  format?: ResumeDateFormat,
): Promise<ProcessedResume> {
  const selectedFormat = format ?? (await getSettings()).documents.resumeDateFormat
  const formatKey = `resume:v2:${selectedFormat}`
  const cached = await getValidProcessedEntity({
    entityType: "resume",
    entityId: resume.id!,
    entityUpdatedAt: resume.updatedAt,
    formatKey,
  })

  if (cached) {
    return { blob: entryToBlob(cached), processedAt: cached.processedAt }
  }

  const expectedUpdatedAt = resume.updatedAt
  const blob = await processResume(await toResumePayload(resume, selectedFormat))

  const currentResume = await db.resumes.get(resume.id!)
  if (!currentResume || currentResume.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
    throw new Error("Resume was modified during PDF generation")
  }

  const processedAt = new Date()
  await saveProcessedEntity({
    entityType: "resume",
    entityId: resume.id!,
    blob,
    processedAt,
    formatKey,
  })

  return { blob, processedAt }
}
