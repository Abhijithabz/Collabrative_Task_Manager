import {
  Bug,
  CheckSquare,
  ClipboardList,
  FolderKanban,
  Gauge,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react'

export const dashboardNavigation = [
  {
    label: 'Workspace',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, end: true },
      { label: 'My Tasks', to: '/dashboard/tasks', icon: CheckSquare },
      { label: 'Projects', to: '/dashboard/projects', icon: FolderKanban },
      { label: 'Requirements', to: '/dashboard/requirements', icon: ClipboardList, managerOnly: true },
      { label: 'Sprints', to: '/dashboard/sprints', icon: Gauge, managerOnly: true },
    ],
  },
  {
    label: 'Delivery',
    items: [
      { label: 'Team', to: '/dashboard/team', icon: Users, managerOnly: true },
      { label: 'QA Management', to: '/dashboard/qa', icon: ShieldCheck },
      { label: 'Release Readiness', to: '/dashboard/release-readiness', icon: ShieldCheck, roles: ['manager', 'qa_tester'] },
      { label: 'Bug Tracking', to: '/dashboard/bugs', icon: Bug, roles: ['manager', 'developer', 'qa_tester'] },
      { label: 'Reports', to: '/dashboard/reports', icon: ClipboardList, managerOnly: true },
    ],
  },
  {
    label: 'Manage',
    items: [{ label: 'Settings', to: '/dashboard/settings', icon: Settings }],
  },
]

export function getDashboardNavigation(role) {
  const isManager = role === 'manager'
  return dashboardNavigation.map((group) => ({
    ...group,
    items: group.items.filter((item) => (!item.managerOnly || isManager) && (!item.roles || item.roles.includes(role))),
  })).filter((group) => group.items.length)
}
