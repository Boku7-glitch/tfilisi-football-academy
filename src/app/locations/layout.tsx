import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'აკადემიის საფეხბურთო ცენტრები',
  description:
    'ტფილისის საფეხბურთო აკადემიის სავარჯიშო ცენტრები და სტადიონები თბილისში: მისამართები და რუკა.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
