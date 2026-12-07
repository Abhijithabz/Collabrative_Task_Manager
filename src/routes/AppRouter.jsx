import { Navigate, Route, Routes } from 'react-router-dom'
import Login from '../pages/auth/Login'
import Signup from '../pages/auth/Signup'
import Reports from '../pages/manager/Reports'
import ManagerDashboard from '../pages/manager/ManagerDashboard'
import DeveloperDashboard from '../pages/developer/DeveloperDashboard'
import QaDashboard from '../pages/qa/QaDashboard'
import MyTasks from '../pages/tasks/MyTasks'
import Projects from '../pages/projects/Projects'
import Requirements from '../pages/requirements/Requirements'
import Sprints from '../pages/sprints/Sprints'
import UserDashboard from '../pages/user/UserDashboard'
import Team from '../pages/manager/Team'
import TestCases from '../pages/qa/TestCases'
import ReleaseReadiness from '../pages/qa/ReleaseReadiness'
import BugTracking from '../pages/bugs/BugTracking'
import Settings from '../pages/settings/Settings'
import AppShell from '../components/layout/AppShell'
import ProtectedRoute, { RoleRoute } from './ProtectedRoute'
import { useAuth } from '../hooks/useAuth'

function DashboardHome() {
  const { user } = useAuth()
  if (user?.role === 'manager') return <ManagerDashboard />
  if (user?.role === 'developer') return <DeveloperDashboard />
  if (user?.role === 'qa_tester') return <QaDashboard />
  return <UserDashboard />
}

function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<AppShell />}>
          <Route index element={<DashboardHome />} />
          <Route path="tasks" element={<MyTasks />} />
          <Route path="projects" element={<Projects />} />
          <Route path="qa" element={<TestCases />} />
          <Route element={<RoleRoute roles={['manager', 'developer', 'qa_tester']} />}>
            <Route path="bugs" element={<BugTracking />} />
          </Route>
          <Route element={<RoleRoute roles={['manager', 'qa_tester']} />}>
            <Route path="release-readiness" element={<ReleaseReadiness />} />
          </Route>
          <Route element={<RoleRoute roles={['manager']} />}>
            <Route path="requirements" element={<Requirements />} />
            <Route path="sprints" element={<Sprints />} />
            <Route path="team" element={<Team />} />
            <Route path="reports" element={<Reports />} />
          </Route>
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default AppRouter
