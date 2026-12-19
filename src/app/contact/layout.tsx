import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'კონტაქტი',
  description:
    'დაგვიკავშირდით: ტფილისის საფეხბურთო აკადემიის ტელეფონი, ელ-ფოსტა და სოციალური ქსელები.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
