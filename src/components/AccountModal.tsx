import { LogOut, Settings, User, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { LocalAccount, SearchPreferences } from '../types/search';

interface AccountModalProps {
  isOpen: boolean;
  account: LocalAccount | null;
  preferences: SearchPreferences;
  onClose: () => void;
  onSignIn: (name: string, email: string) => void;
  onSignOut: () => void;
  onOpenSettings: () => void;
}

export function AccountModal({
  isOpen,
  account,
  preferences,
  onClose,
  onSignIn,
  onSignOut,
  onOpenSettings,
}: AccountModalProps) {
  const [name, setName] = useState(account?.name || '');
  const [email, setEmail] = useState(account?.email || '');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your display name.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address or leave it blank.');
      return;
    }
    setError('');
    onSignIn(name.trim(), email.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#14171F] border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="account-modal-title" className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {account ? 'SearLok Account' : 'Sign in to SearLok'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {account ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3.5 pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <div className="w-11 h-11 rounded-full bg-red-600 text-white font-semibold text-base flex items-center justify-center uppercase shrink-0">
                {account.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="font-medium text-zinc-900 dark:text-zinc-100 truncate">{account.name}</p>
                {account.email && (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 truncate">{account.email}</p>
                )}
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Active Profile Preferences</p>
              <div className="grid grid-cols-2 gap-y-2 text-zinc-700 dark:text-zinc-300">
                <span className="text-zinc-500 dark:text-zinc-400">Theme</span>
                <span className="capitalize font-medium">{preferences.theme}</span>
                <span className="text-zinc-500 dark:text-zinc-400">Region</span>
                <span className="font-medium">{preferences.region}</span>
                <span className="text-zinc-500 dark:text-zinc-400">Safe Search</span>
                <span className="capitalize font-medium">{preferences.safeSearch}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span>Preferences</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Create a local SearLok profile to keep your search language, theme, and safe search preferences saved on this device.
            </p>

            <div>
              <label
                htmlFor="account-name"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Display name
              </label>
              <input
                id="account-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#0B0D11] border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="account-email"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Email (optional)
              </label>
              <input
                id="account-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#0B0D11] border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
              />
            </div>

            {error && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span>Continue</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
