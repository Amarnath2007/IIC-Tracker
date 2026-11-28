import React from 'react';

export const DepartmentHeader: React.FC = () => {
  return (
    <header className="bg-white border-b-2 border-[#145A42] shadow-xs relative">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 sm:h-24 gap-2 sm:gap-6">
          {/* LEFT SECTION: PSGCAS Branding */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0 min-w-0">
            <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white rounded-xl flex items-center justify-center p-1 shrink-0 border border-[#DFEAE2] shadow-xs">
              <img
                src="/psgcas.png"
                alt="PSG College of Arts & Science Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-base md:text-lg font-bold text-[#145A42] tracking-tight leading-tight">
                <span className="sm:hidden">PSGCAS</span>
                <span className="hidden sm:inline">PSG College of Arts &amp; Science</span>
              </h1>
              <p className="text-[10px] sm:text-xs font-medium text-[#64756B] leading-tight sm:leading-normal mt-0.5">
                <span className="sm:hidden">CII&amp;E</span>
                <span className="hidden sm:inline">Centre for Innovation, Incubation &amp; Entrepreneurship (CII&amp;E)</span>
              </p>
            </div>
          </div>

          {/* RIGHT SECTION: IIC Report Tracker Branding */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0 min-w-0 text-left">
            <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white rounded-xl flex items-center justify-center p-1 shrink-0 border border-[#DFEAE2] shadow-xs">
              <img
                src="/IIC.png"
                alt="Institution's Innovation Council Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-base md:text-lg font-bold text-[#145A42] tracking-tight leading-tight">
                <span className="sm:hidden">IIC Tracker</span>
                <span className="hidden sm:inline">IIC Report Tracker</span>
              </h2>
              <p className="text-[10px] sm:text-xs font-medium text-[#64756B] leading-tight sm:leading-normal mt-0.5">
                <span className="sm:hidden">Submission Portal</span>
                <span className="hidden sm:inline">Department Submission Portal</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
