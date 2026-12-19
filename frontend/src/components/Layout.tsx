import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from './ui';
import { NotificationBell } from './NotificationBell';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-navy-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`;

export function Layout() {
  const { user, logout, hasPermission, hasRole } = useAuth();
  const navigate = useNavigate();

  const links = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/resources', label: 'Resources' },
    { to: '/reservations', label: 'Reservations' },
    { to: '/waitlist', label: 'Waitlist' },
    { to: '/checkin', label: 'Check-in' },
    { to: '/calendar', label: 'Calendar' },
    ...(hasPermission('reports.view') ? [{ to: '/reports', label: 'Reports' }] : []),
    ...(hasPermission('approvals.view') ? [{ to: '/approvals', label: 'Approvals' }] : []),
    ...(hasPermission('users.view', 'trainings.manage', 'eligibility.manage') ? [{ to: '/admin', label: 'Administration' }] : []),
    { to: '/profile', label: 'Profile' }
  ];

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-4 lg:block">
          <div>
            <p className="text-lg font-bold text-navy-900">Campus Reserve</p>
            <p className="text-xs text-slate-500">Facilities & Equipment</p>
          </div>
          {user && <p className="mt-2 text-xs text-slate-500 lg:hidden">{user.firstName} {user.lastName}</p>}
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-4 lg:flex-col">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className={navClass}>{link.label}</NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
          <div>
            <p className="text-sm font-medium text-slate-500">{user?.roles.join(', ') || 'User'}</p>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <span className="hidden text-sm text-slate-600 sm:block">{user?.firstName} {user?.lastName}</span>
            <Button variant="secondary" onClick={() => { logout(); navigate('/login'); }}>Logout</Button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
