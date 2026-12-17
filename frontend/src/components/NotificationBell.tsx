import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

export function NotificationBell() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const load = () => {
      api.get('/notifications/unread-count').then((r) => setCount(r.data.data.count)).catch(() => {});
    };
    load();
    const timer = setInterval(load, 30000);
    window.addEventListener('notifications:changed', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('notifications:changed', load);
    };
  }, []);

  return (
    <Link to="/notifications" className="relative rounded-lg px-2 py-1 text-lg hover:bg-slate-100" aria-label="Notifications">
      <span aria-hidden="true">🔔</span>
      {count > 0 && (
        <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs font-semibold text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}