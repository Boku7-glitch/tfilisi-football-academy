import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'კონფიდენციალურობის პოლიტიკა',
  description:
    'რა პერსონალურ მონაცემებს აგროვებს ტფილისის საფეხბურთო აკადემია, რისთვის იყენებს მათ და როგორ შეგიძლიათ მათი ნახვა, შესწორება ან წაშლა.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
