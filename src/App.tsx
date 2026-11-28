import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import { DepartmentPortal } from '@/pages/DepartmentPortal';
import { CoordinatorPortal } from '@/pages/CoordinatorPortal';
import { CorrectionPortal } from '@/pages/CorrectionPortal';

function SubmitRoute() {
  const [searchParams] = useSearchParams();
  const fixId = searchParams.get('fix') || searchParams.get('id');
  const token = searchParams.get('t');

  if (fixId && token) {
    return <CorrectionPortal />;
  }
  return <DepartmentPortal />;
}

export function App() {
  const defaultRoute = import.meta.env.VITE_PORTAL_MODE === 'coordinator' ? '/coordinator' : '/submit';

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/submit" element={<SubmitRoute />} />
        <Route path="/fix" element={<CorrectionPortal />} />
        <Route path="/coordinator" element={<CoordinatorPortal />} />
        <Route path="/" element={<Navigate to={defaultRoute} replace />} />
        <Route path="*" element={<Navigate to={defaultRoute} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
