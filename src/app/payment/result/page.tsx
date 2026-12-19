import type { Metadata } from 'next';
import { Suspense } from 'react';
import PaymentResult from './PaymentResult';

// Where Bank of Georgia sends the parent back after paying (success and fail both come here;
// the real result is always checked with the bank, never taken from the address).

export const metadata: Metadata = {
  title: 'გადახდის შედეგი',
  robots: { index: false, follow: false },
};

export default function PaymentResultPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <PaymentResult />
    </Suspense>
  );
}
