import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'მართვის პანელი',
  description:
    'მწვრთნელებისა და ადმინისტრაციის პანელი.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
