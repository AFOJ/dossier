import { FileAddIcon } from "@hugeicons/core-free-icons"
import { IsometricCircleX, IsometricLibraryAdd } from "@/components/illustrations"
import { ButtonLink, Heading3, Subheading } from "@/components/ui"
import type { ResumeQueryItem } from "@/db/resume"
import { type useResumeTable } from "@/hooks/useResumeTable"
import { ResumesTable } from "@/pages/resumes/list/components/ResumesTable"
import { TableSkeleton } from "@/components/table"

type ResumeTableState = ReturnType<typeof useResumeTable>

type ResumeListContentProps = {
  table: ResumeTableState
  onPreview: (resume: ResumeQueryItem) => void
  onExport: (resume: ResumeQueryItem) => void
  onDuplicate: (resume: ResumeQueryItem) => void
  onDelete: (resume: ResumeQueryItem) => void
}

export function ResumeListContent(props: Readonly<ResumeListContentProps>) {
  const { table, onPreview, onExport, onDuplicate, onDelete } = props

  if (table.isLoading || table.totalDbCount === undefined) {
    return (
      <TableSkeleton
        headers={["Resume title", "Created", "Last updated"]}
        actionButtonCount={5}
        ariaLabel="Loading resumes"
      />
    )
  }

  const dbCount = table.totalDbCount
  const isSettled = !table.isSearchPending && !table.isRefreshing
  const effectiveQuery = isSettled ? table.query : table.resultQuery

  if (dbCount === 0) {
    return <EmptyState />
  }

  if (table.totalCount === 0 && effectiveQuery.trim() !== "") {
    return <NoResults query={effectiveQuery} />
  }

  const isAllSelected = table.isAllSelected
  const isIndeterminate = table.selectedCount > 0 && !isAllSelected

  return (
    <div aria-busy={!isSettled}>
      <ResumesTable
        resumes={table.pageItems ?? []}
        page={table.page}
        perPage={table.perPage}
        totalPages={table.totalPages}
        totalCount={table.totalCount}
        onPageChange={table.setPage}
        onPerPageChange={table.setPerPage}
        onPreview={onPreview}
        onExport={onExport}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
        selectedIds={table.selectedIds}
        isAllSelected={isAllSelected}
        isIndeterminate={isIndeterminate}
        onToggleSelect={table.toggleSelect}
        onSelectAll={table.selectAll}
        onClearSelection={table.clearSelection}
      />
    </div>
  )
}

function NoResults({ query }: Readonly<{ query: string }>) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[10px] border border-dashed border-gray-300 bg-white p-12 text-center">
      <IsometricCircleX />
      <Heading3>No matches</Heading3>
      <Subheading>
        No resumes match "<span className="break-all">{query}</span>".
      </Subheading>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[10px] border border-dashed border-gray-300 bg-white p-12 text-center">
      <IsometricLibraryAdd />
      <Heading3>No resumes yet</Heading3>
      <Subheading>Create your first resume to get started.</Subheading>
      <ButtonLink icon={FileAddIcon} intent="secondary" to="/app/resumes/create">
        Create your first resume
      </ButtonLink>
    </div>
  )
}
