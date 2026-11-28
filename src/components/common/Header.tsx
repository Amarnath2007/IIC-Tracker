import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, LogOut, ExternalLink } from 'lucide-react';

interface HeaderProps {
  variant?: 'department' | 'coordinator';
  userEmail?: string;
  onLogout?: () => void;
  isTestMode?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  variant = 'department',
  userEmail,
  onLogout,
  isTestMode = false,
}) => {
  return (
    <header className="bg-white border-b border-[#DFEAE2] sticky top-0 z-40 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo and Titles */}
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="bg-white p-1 rounded-xl border border-[#DFEAE2] shadow-xs flex items-center justify-center h-12 w-12 sm:h-14 sm:w-14 overflow-hidden shrink-0">
                <img
                  src="/psgcas.png"
                  alt="PSG College of Arts & Science Crest"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="h-8 w-px bg-[#DFEAE2] hidden sm:block" />
              <div className="bg-white p-1 rounded-xl border border-[#DFEAE2] shadow-xs flex items-center justify-center h-12 w-12 sm:h-14 sm:w-14 overflow-hidden shrink-0">
                <img
                  src="/IIC.png"
                  alt="Institution's Innovation Council (IIC) Logo"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64756B]">
                  PSG College of Arts &amp; Science
                </span>
                {isTestMode && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                    TEST MODE
                  </span>
                )}
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-[#145A42] tracking-tight leading-tight">
                Centre for Innovation, Incubation &amp; Entrepreneurship
              </h1>
              <p className="text-xs font-medium text-[#198754]">
                Institution’s Innovation Council (IIC 9.0) · Report Tracker
              </p>
            </div>
          </div>

          {/* Right Navigation / User actions */}
          <div className="flex items-center gap-3">
            {variant === 'department' ? (
              <Link
                to="/coordinator"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145A42] bg-[#F5F9F6] hover:bg-[#DDF3E8] border border-[#DFEAE2] px-3.5 py-2 rounded-xl transition-colors"
                title="Coordinator Portal Login"
              >
                <ShieldCheck className="w-4 h-4 text-[#198754]" />
                <span className="hidden sm:inline">Coordinator Portal</span>
              </Link>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/submit"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#64756B] hover:text-[#145A42] px-3 py-1.5 rounded-lg hover:bg-[#F5F9F6] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Submission Form
                </Link>
                {userEmail && (
                  <div className="hidden lg:flex flex-col text-right">
                    <span className="text-xs font-medium text-[#1C3027]">{userEmail}</span>
                    <span className="text-[10px] text-[#198754] font-semibold">CII&amp;E Coordinator</span>
                  </div>
                )}
                {onLogout && (
                  <button
                    onClick={onLogout}
                    type="button"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
