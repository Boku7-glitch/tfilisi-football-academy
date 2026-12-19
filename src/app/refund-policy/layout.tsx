import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'მიწოდების, გაუქმებისა და თანხის დაბრუნების პოლიტიკა',
  description:
    'როგორ გეწევათ ტფილისის საფეხბურთო აკადემიის მომსახურება ონლაინ გადახდის შემდეგ, როგორ გააუქმოთ წევრობა და როდის გიბრუნდებათ თანხა.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
