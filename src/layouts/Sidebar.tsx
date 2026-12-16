import { NavLink } from "react-router-dom"
import {
  File01Icon,
  FileAddIcon,
  FileUploadIcon,
  UserIcon,
  Mail01Icon,
  MailAdd01Icon,
  MailUpload01Icon,
  Tag01Icon,
  Settings01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type HugeiconsIconProps } from "@hugeicons/react"
import { Divider } from "@/components/ui"
import useProtectedRouteData from "@/hooks/useProtectedRouteData"
import { prefetchNavigation } from "@/lib/navigationPrefetch"
import { cn } from "@/utils"
import { DossierLogo } from "@/components/DossierLogo"

type NavItem = {
  to: string
  label: string
  icon: HugeiconsIconProps["icon"]
  end?: boolean
}

const NAV_SECTIONS: { label: string; items: NavItem[] }[] = [
  {
    label: "Resumes",
    items: [
      { to: "/app/resumes", label: "Resumes", icon: File01Icon, end: true },
      { to: "/app/resumes/create", label: "Create", icon: FileAddIcon },
      { to: "/app/resumes/upload", label: "Upload", icon: FileUploadIcon },
    ],
  },
  {
    label: "Cover Letters",
    items: [
      { to: "/app/cover-letters", label: "Cover Letters", icon: Mail01Icon, end: true },
      { to: "/app/cover-letters/create", label: "Create", icon: MailAdd01Icon },
      { to: "/app/cover-letters/upload", label: "Upload", icon: MailUpload01Icon },
    ],
  },
  {
    label: "Workspace",
    items: [
      { to: "/app/profile", label: "Profile", icon: UserIcon },
      { to: "/app/tags", label: "Tags", icon: Tag01Icon },
      { to: "/app/settings", label: "Settings", icon: Settings01Icon },
    ],
  },
]

function getInitials(fullName: string) {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

type SidebarProps = {
  onNavigate?: () => void
  className?: string
}

export function Sidebar(props: Readonly<SidebarProps>) {
  const { onNavigate, className } = props
  const { profile } = useProtectedRouteData()

  return (
    <aside className={cn("app-surface flex h-full flex-col", className)}>
      <div className="flex items-center gap-2.5 border-b border-gray-200 px-4 py-4">
        <DossierLogo className="size-8 text-gray-900" />
        <span className="font-heading text-lg font-bold text-gray-900">Dossier</span>
      </div>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 pt-4">
        {NAV_SECTIONS.map((section, index) => (
          <div key={section.label} className="space-y-1">
            <p className="px-3 pb-1 text-xs font-medium text-gray-500">{section.label}</p>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                onPointerEnter={() => prefetchNavigation(item.to)}
                onFocus={() => prefetchNavigation(item.to)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-gray-100 text-gray-900"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
                  )
                }
              >
                <HugeiconsIcon icon={item.icon} size={18} strokeWidth={2} className="shrink-0" />
                {item.label}
              </NavLink>
            ))}
            {index < NAV_SECTIONS.length - 1 && <Divider />}
          </div>
        ))}
      </nav>

      <div className="border-t border-gray-200">
        <div className="flex items-center gap-3 px-5 py-3">
          <span
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gray-900 text-sm font-semibold text-white"
          >
            {getInitials(profile.full_name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-gray-900">{profile.full_name}</p>
            {profile.role && <p className="truncate text-xs text-gray-500">{profile.role}</p>}
          </div>
        </div>
      </div>
    </aside>
  )
}
