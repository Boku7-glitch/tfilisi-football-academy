import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'სიახლეები',
  description:
    'ტფილისის საფეხბურთო აკადემიის სიახლეები, ტურნირები და მატჩების შედეგები.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
