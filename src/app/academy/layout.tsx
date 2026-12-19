import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ტფილისის აკადემია',
  description:
    'ტფილისის საფეხბურთო აკადემიის შესახებ: ჩვენი მიზნები, სავარჯიშო ფილოსოფია, ტურნირები და შეხვედრები.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
