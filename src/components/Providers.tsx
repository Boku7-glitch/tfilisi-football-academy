'use client';

import React from 'react';
import { LanguageProvider } from '../context/LanguageContext';
import { AcademyProvider } from '../context/AcademyContext';
import { ToastProvider } from '../context/ToastContext';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <AcademyProvider>
        <ToastProvider>
          {children}
        </ToastProvider>
      </AcademyProvider>
    </LanguageProvider>
  );
}
