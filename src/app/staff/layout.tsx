import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'სტაფი',
  description:
    'ტფილისის საფეხბურთო აკადემიის სტაფი და მენეჯმენტი.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
