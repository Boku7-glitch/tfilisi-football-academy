import type { Metadata } from "next";
import "./globals.css";
import Providers from "../components/Providers";

export const metadata: Metadata = {
  title: {
    default: "ტფილისის საფეხბურთო აკადემია | Tfilisi Football Academy",
    template: "%s | ტფილისის საფეხბურთო აკადემია",
  },
  description:
    "საფეხბურთო აკადემია ბავშვებისა და მოზარდებისთვის. ასაკობრივი ჯგუფები (2012-2019 წწ), განრიგი, ლოკაციები, ინდივიდუალური მომზადება და პირადი კაბინეტი.",
  keywords: [
    "საფეხბურთო აკადემია",
    "ფეხბურთი ბავშვებისთვის",
    "თბილისი",
    "Tfilisi Football Academy",
    "ტფილისის აკადემია",
  ],
  openGraph: {
    title: "ტფილისის საფეხბურთო აკადემია | Tfilisi Football Academy",
    description:
      "საფეხბურთო აკადემია ბავშვებისა და მოზარდებისთვის თბილისში — პროფესიონალი მწვრთნელები, თანამედროვე სტადიონები და ასაკობრივი ჯგუფები.",
    type: "website",
    locale: "ka_GE",
    siteName: "Tfilisi Football Academy",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ka" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
