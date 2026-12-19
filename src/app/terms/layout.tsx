import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'წესები და პირობები',
  description:
    'ტფილისის საფეხბურთო აკადემიის მომსახურების, ფასების, რეგისტრაციისა და ონლაინ გადახდის წესები და პირობები.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
