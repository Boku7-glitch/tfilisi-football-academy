import type { Metadata } from "next";
import "./globals.css";
import Providers from "../components/Providers";

export const metadata: Metadata = {
  // Public address of the site (set NEXT_PUBLIC_SITE_URL in .env.local / on the host), used for
  // absolute links in social previews and the sitemap.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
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
  // Large preview picture on X/Twitter too (the picture itself is app/opengraph-image.tsx).
  twitter: {
    card: "summary_large_image",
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
