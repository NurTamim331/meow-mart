import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function MeowMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#16181D" stroke="#262A33" strokeWidth="1.5" />
      <path
        d="M8.5 13L11 7.5L15 11H17L21 7.5L23.5 13V19C23.5 22.5 20.5 24.5 16 24.5C11.5 24.5 8.5 22.5 8.5 19V13Z"
        stroke="#B6F500"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="13.25" cy="16.5" r="1.35" fill="#B6F500" />
      <circle cx="18.75" cy="16.5" r="1.35" fill="#B6F500" />
    </svg>
  );
}

export default function Navbar({ onOpenSearch }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }) =>
    `whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
      isActive
        ? 'bg-[#1D2026] text-[#B6F500] ring-1 ring-[#262A33]'
        : 'text-zinc-400 hover:bg-[#16181D] hover:text-[#F5F5F4]'
    }`;

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#262A33] bg-[#0E0F12]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand + Nav Links */}
        <div className="flex min-w-0 items-center gap-4 lg:gap-6">
          <Link to="/" className="flex shrink-0 items-center gap-2.5">
            <MeowMark />
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-sm font-extrabold tracking-tight text-[#F5F5F4]">
                MEOW MART
              </span>
              <span className="hidden rounded border border-[#262A33] bg-[#16181D] px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-400 sm:inline-block">
                LAB
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Bento Drops
            </NavLink>
            <Link
              to="/?category=Keyboards"
              className="whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-[#16181D] hover:text-[#F5F5F4]"
            >
              Keyboards
            </Link>
            <Link
              to="/?deals=1"
              className="whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-[#16181D] hover:text-[#F5F5F4]"
            >
              30d Lows
            </Link>
            {isAdmin && (
              <NavLink to="/admin/products" className={navLinkClass}>
                Admin Lab
              </NavLink>
            )}
            {user && (
              <NavLink to="/profile" className={navLinkClass}>
                Profile
              </NavLink>
            )}
          </nav>
        </div>

        {/* Right Controls: ⌘K Search + Auth */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#262A33] bg-[#16181D] px-2.5 py-1.5 text-xs text-zinc-400 transition hover:border-[#3A4150] hover:text-[#F5F5F4] sm:min-w-[170px] sm:justify-between lg:min-w-[220px]"
            title="Search gear (Ctrl+K / ⌘K)"
          >
            <span className="flex items-center gap-2 truncate">
              <svg
                className="h-3.5 w-3.5 shrink-0 text-zinc-500"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <span className="hidden truncate sm:inline">Search gear...</span>
            </span>
            <kbd className="hidden shrink-0 rounded border border-[#262A33] bg-[#0E0F12] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-block">
              ⌘K
            </kbd>
          </button>

          {user ? (
            <>
              <div className="hidden items-center gap-2 rounded-lg border border-[#262A33] bg-[#16181D] px-2.5 py-1.5 font-mono text-[11px] lg:flex">
                <span className="max-w-[120px] truncate text-[#F5F5F4]">{user.name}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                    isAdmin
                      ? 'bg-[#B6F500] text-[#0E0F12]'
                      : 'border border-[#262A33] bg-[#0E0F12] text-zinc-300'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer whitespace-nowrap rounded-lg border border-[#262A33] bg-[#16181D] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#3A4150] hover:text-white"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="whitespace-nowrap rounded-lg border border-[#262A33] bg-[#16181D] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#F5F5F4] transition hover:border-[#3A4150]"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="whitespace-nowrap rounded-lg bg-[#B6F500] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wide text-[#0E0F12] transition hover:bg-[#C8FF1A]"
              >
                Join Lab
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Compact mobile nav strip */}
      <nav className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-[#262A33] px-4 py-1.5 md:hidden">
        <NavLink to="/" end className={navLinkClass}>
          Bento Drops
        </NavLink>
        <Link
          to="/?category=Keyboards"
          className="whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400"
        >
          Keyboards
        </Link>
        <Link
          to="/?deals=1"
          className="whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400"
        >
          30d Lows
        </Link>
        {isAdmin && (
          <NavLink to="/admin/products" className={navLinkClass}>
            Admin Lab
          </NavLink>
        )}
        {user && (
          <NavLink to="/profile" className={navLinkClass}>
            Profile
          </NavLink>
        )}
      </nav>
    </header>
  );
}
