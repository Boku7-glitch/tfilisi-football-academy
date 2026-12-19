import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ჯგუფები / რეგისტრაცია',
  description:
    'ასაკობრივი ჯგუფები, ვარჯიშის განრიგი, ფასები და რეგისტრაცია ტფილისის საფეხბურთო აკადემიაში.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
