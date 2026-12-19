'use client';

import React from 'react';
import { LanguageProvider } from '../context/LanguageContext';
import { AcademyProvider } from '../context/AcademyContext';
import { ToastProvider } from '../context/ToastContext';
import WriteErrorToaster from './WriteErrorToaster';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <AcademyProvider>
        <ToastProvider>
          <WriteErrorToaster />
          {children}
        </ToastProvider>
      </AcademyProvider>
    </LanguageProvider>
  );
}
