import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button, Heading3 } from "@/components/ui"
import { useToast } from "@/components/toast"
import type { ModalContentProps } from "@/components/modal"
import { deleteProfile } from "@/db/profile"
import { releaseUnsavedChangesGuard } from "@/lib/unsavedChangesGuard"

export function DeleteProfileDialog({ close }: Readonly<ModalContentProps<undefined>>) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()
  const navigate = useNavigate()

  const handleDelete = async () => {
    setIsDeleting(true)
    setError(null)

    try {
      await deleteProfile()
      close()
      // The profile is already gone, so the unsaved-changes guard must not turn
      // this redirect into a discard prompt: staying would leave the user on a
      // form for data that no longer exists.
      releaseUnsavedChangesGuard()
      navigate("/app/setup")
    } catch (error) {
      setError("Unable to delete your profile. Please try again.")
      toast.error("Failed to delete profile", "Please try again.")
      setIsDeleting(false)
      console.error("Failed to delete profile:", error)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Heading3>Delete profile?</Heading3>
        <p className="text-sm leading-6 text-gray-600">
          This will permanently delete your profile and{" "}
          <span className="font-medium text-gray-900">all of your documents</span>. If you want to
          keep your data for use in another browser or share it with someone, export it first. This
          action cannot be undone.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" intent="secondary" onClick={close} disabled={isDeleting} autoFocus>
          Cancel
        </Button>
        <Button
          type="button"
          onClick={handleDelete}
          disabled={isDeleting}
          className="bg-red-700 enabled:hover:bg-red-800 focus:ring-red-500"
        >
          {isDeleting ? "Deleting..." : "Delete profile"}
        </Button>
      </div>
    </div>
  )
}
