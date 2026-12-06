import React, { useState, useRef, useEffect } from 'react';
import {
  Shield,
  Search,
  Plus,
  LayoutGrid,
  List,
  User as UserIcon,
  LogOut,
  LogIn,
  Settings,
  Sparkles,
  Command,
  History
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ViewMode } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenQuickAdd: () => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
  onOpenActivityLog: () => void;
  onToggleMobileSidebar: () => void;
  onFocusMobileSearch?: () => void;
  onGoHome?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  onOpenQuickAdd,
  onOpenSettings,
  onOpenAuth,
  onOpenActivityLog,
  onToggleMobileSidebar,
  onFocusMobileSearch,
  onGoHome
}) => {
  const { currentUser, isGuest, signOut } = useAuth();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileDropdownOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [profileDropdownOpen]);

  return (
    <header className="sticky top-0 z-30 h-14 sm:h-16 w-full border-b border-slate-800/80 bg-[#0B0F19]/95 backdrop-blur-md px-3 sm:px-6">
      <div className="flex h-full items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Wordmark & Brand Identity */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={onToggleMobileSidebar}
            className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
            aria-label="Toggle Navigation Menu"
          >
            <div className="w-5 h-4 flex flex-col justify-between">
              <span className="w-full h-0.5 bg-current rounded-full" />
              <span className="w-full h-0.5 bg-current rounded-full" />
              <span className="w-full h-0.5 bg-current rounded-full" />
            </div>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-600/30 transition-colors">
              <Shield className="w-4 h-4" />
            </div>
            <span className="text-slate-100 font-semibold tracking-tight">PocketVault</span>
          </button>
        </div>

        {/* Zone 2: Desktop Global Search Bar */}
        <div className="hidden md:block flex-1 max-w-md mx-4">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              id="vault-search-desktop"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search items, notes, tags..."
              className="w-full rounded-lg border border-slate-800 bg-[#111827]/80 pl-9 pr-14 py-2 text-xs text-slate-200 placeholder-slate-500 transition-colors focus:border-indigo-500 focus:bg-[#111827] focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-[10px] font-mono text-slate-500 bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700/60 pointer-events-none">
              <Command className="w-2.5 h-2.5" />
              <span>K</span>
            </div>
          </div>
        </div>

        {/* Zone 3: Actions, View Switcher & Account Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden sm:flex">
            <PWAInstallButton />
          </div>

          {/* Mobile Search Quick Focus Button */}
          {onFocusMobileSearch && (
            <button
              onClick={onFocusMobileSearch}
              className="md:hidden p-2 rounded-lg border border-slate-800 bg-[#111827]/70 text-slate-400 hover:text-white transition-colors min-w-[38px] min-h-[38px] flex items-center justify-center"
              aria-label="Search Vault"
              title="Search Vault"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {/* Activity Log Quick Button */}
          <button
            onClick={onOpenActivityLog}
            className="p-2 rounded-lg border border-slate-800 bg-[#111827]/70 text-slate-400 hover:text-indigo-400 hover:border-slate-700 transition-colors shrink-0 min-w-[38px] min-h-[38px] flex items-center justify-center"
            title="View Activity Log"
            aria-label="View Activity Log"
          >
            <History className="w-4 h-4" />
          </button>

          {/* Desktop Grid / List Switcher */}
          <div className="hidden md:flex items-center p-0.5 rounded-lg border border-slate-800 bg-[#111827]/70">
            <button
              onClick={() => onViewModeChange('grid')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Grid View"
              aria-label="Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onViewModeChange('list')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'list' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="List View"
              aria-label="List View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Add Primary CTA */}
          <button
            onClick={onOpenQuickAdd}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 active:scale-[0.98] transition-all shrink-0 cursor-pointer min-h-[38px]"
            aria-label="Quick Add"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Quick Add</span>
            <span className="sm:hidden">Add</span>
          </button>

          {/* User Account / Profile Button */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className="flex items-center justify-center rounded-lg border border-slate-800 bg-[#111827] p-1.5 hover:border-slate-700 hover:bg-slate-800/60 transition-colors min-w-[38px] min-h-[38px]"
              aria-label="User Account Menu"
              aria-expanded={profileDropdownOpen}
            >
              {currentUser?.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={currentUser.displayName || 'Avatar'}
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-slate-300">
                  <UserIcon className="w-3.5 h-3.5" />
                </div>
              )}
            </button>

            {profileDropdownOpen && (
              <div
                className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-800 bg-[#111827] p-1.5 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-100"
                onClick={() => setProfileDropdownOpen(false)}
              >
                <div className="px-3 py-2 border-b border-slate-800/80">
                  <p className="text-xs font-semibold text-white truncate">
                    {currentUser?.displayName || (currentUser ? 'Vault User' : 'Guest Locker')}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {currentUser?.email || 'Local Offline Mode'}
                  </p>
                </div>

                <div className="py-1">
                  <button
                    onClick={onOpenActivityLog}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800/70 rounded-lg transition-colors text-left"
                  >
                    <History className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Activity Log</span>
                  </button>

                  <button
                    onClick={onOpenSettings}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800/70 rounded-lg transition-colors text-left"
                  >
                    <Settings className="w-3.5 h-3.5 text-slate-400" />
                    <span>Locker Settings</span>
                  </button>

                  {isGuest && (
                    <button
                      onClick={onOpenAuth}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/40 rounded-lg transition-colors text-left"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Sign In / Sync Cloud</span>
                    </button>
                  )}
                </div>

                <div className="pt-1 border-t border-slate-800/80">
                  {currentUser ? (
                    <button
                      onClick={() => signOut()}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 rounded-lg transition-colors text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  ) : (
                    <button
                      onClick={onOpenAuth}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/30 rounded-lg transition-colors text-left"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
