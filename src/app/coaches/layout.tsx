import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'მწვრთნელები',
  description:
    'ტფილისის საფეხბურთო აკადემიის მწვრთნელები: ლიცენზიები, გამოცდილება და სპეციალიზაცია.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
