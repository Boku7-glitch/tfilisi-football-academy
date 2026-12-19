'use client';

// Terms and conditions, required by Bank of Georgia for online payments. DRAFT written from what the
// site and the academy actually do; have it checked by the academy's management / a lawyer.

import React from 'react';
import Link from 'next/link';
import LegalPage, { LegalSection } from '../../components/LegalPage';
import { useAcademy } from '../../context/AcademyContext';
import { COMPANY, companyDisplayName } from '../../lib/company';

const LAST_UPDATED = '20 დეკემბერი, 2026';

const link = 'text-blue-700 font-bold underline';

export default function TermsPage() {
  const { groups } = useAcademy();

  return (
    <LegalPage
      title="წესები და პირობები"
      lastUpdated={LAST_UPDATED}
      intro={
        <p>
          ეს პირობები ეხება ტფილისის საფეხბურთო აკადემიის ვებსაიტით სარგებლობას, ბავშვის რეგისტრაციასა და
          საწევრო გადასახადის ონლაინ გადახდას. საიტზე რეგისტრაციითა და გადახდით ადასტურებთ, რომ გაეცანით და
          ეთანხმებით ამ პირობებს.
        </p>
      }
    >
      <LegalSection title="1. ვინ ვართ">
        <p>
          მომსახურებას გიწევთ {companyDisplayName()}. მისამართი: {COMPANY.address}. ტელეფონი:{' '}
          <a href={COMPANY.phoneHref} className={link}>{COMPANY.phone}</a>, ელ-ფოსტა:{' '}
          <a href={`mailto:${COMPANY.email}`} className={link}>{COMPANY.email}</a>. მეტი აკადემიის შესახებ —{' '}
          <Link href="/academy" className={link}>ჩვენ შესახებ</Link>.
        </p>
      </LegalSection>

      <LegalSection title="2. მომსახურების აღწერა">
        <p>
          აკადემია ატარებს ბავშვთა ფეხბურთის ჯგუფურ ვარჯიშებს ასაკობრივ ჯგუფებში. თითოეულ ჯგუფს აქვს საკუთარი
          განრიგი, სავარჯიშო ლოკაცია და მწვრთნელი (იხ. <Link href="/groups" className={link}>ჯგუფები</Link> და{' '}
          <Link href="/locations" className={link}>ლოკაციები</Link>). ყოველთვიური საწევრო მოიცავს ერთი
          კალენდარული თვის ვარჯიშებს ჯგუფის განრიგის მიხედვით.
        </p>
        <p>
          რეგისტრირებულ მშობელს აქვს პირადი კაბინეტი, სადაც ჩანს ბავშვის ჯგუფი, განრიგი, მატჩები, გადახდები და
          ელექტრონული ქვითრები.
        </p>
      </LegalSection>

      <LegalSection title="3. ფასები">
        <div id="prices" className="scroll-mt-24 space-y-2.5">
          <p>
            ფასები მითითებულია ქართულ ლარში (GEL), ერთი თვის საწევროსთვის. თუ აკადემიამ ბავშვისთვის ინდივიდუალური
            ფასი დააწესა (მაგ. ფასდაკლება), ის ჩანს პირად კაბინეტში გადახდამდე. გადასახდელი თანხა ყოველთვის
            ნაჩვენებია გადახდის ღილაკზე და ბანკის გადახდის გვერდზე.
          </p>
          {groups.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="py-2 px-3 font-bold">ჯგუფი</th>
                    <th className="py-2 px-3 font-bold">დაბ. წლები</th>
                    <th className="py-2 px-3 font-bold">ლოკაცია</th>
                    <th className="py-2 px-3 font-bold text-right whitespace-nowrap">თვიური საფასური</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {groups.map((g) => (
                    <tr key={g.id}>
                      <td className="py-2 px-3 font-bold text-slate-900">{g.name}</td>
                      <td className="py-2 px-3">{g.birthYears}</td>
                      <td className="py-2 px-3">{g.locationName}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold whitespace-nowrap">{g.monthlyFee} ₾</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </LegalSection>

      <LegalSection title="4. რეგისტრაცია და ანგარიში">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>ბავშვს არეგისტრირებს მშობელი ან კანონიერი წარმომადგენელი საკუთარი ანგარიშით.</li>
          <li>რეგისტრაციისას მითითებული მონაცემები უნდა იყოს სწორი; ცვლილების შემთხვევაში შეგვატყობინეთ.</li>
          <li>ანგარიშის პაროლის დაცვაზე პასუხისმგებელია მისი მფლობელი.</li>
        </ul>
      </LegalSection>

      <LegalSection title="5. გადახდა">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>საწევრო იხდება ყოველთვიურად, მიმდინარე თვის 25 რიცხვამდე. პირველი თვის საფასური იხდება რეგისტრაციისას.</li>
          <li>
            ონლაინ გადახდა ხორციელდება სს „საქართველოს ბანკის“ დაცულ გვერდზე: Visa ან Mastercard ბარათით,
            Apple Pay-ით, Google Pay-ით ან ბანკის ინტერნეტ ბანკით. ბარათის მონაცემებს ჩვენი საიტი არ ხედავს და არ ინახავს.
          </li>
          <li>წარმატებული გადახდის შემდეგ ელექტრონული ქვითარი ჩანს პირად კაბინეტში.</li>
          <li>ბარათიდან თანხის ავტომატური ჩამოჭრა არ ხდება — ყოველ თვეს თქვენ თვითონ იხდით.</li>
        </ul>
      </LegalSection>

      <LegalSection title="6. მიწოდება, გაუქმება და თანხის დაბრუნება">
        <p>
          მომსახურების მიწოდების, წევრობის გაუქმებისა და თანხის დაბრუნების წესები აღწერილია{' '}
          <Link href="/refund-policy" className={link}>შესაბამის პოლიტიკაში</Link>. მოკლედ: სრული თანხა ბრუნდება,
          თუ გაუქმებას მოითხოვთ გადახდილი თვის დაწყებამდე ან ამ თვეში ბავშვის პირველ ვარჯიშამდე.
        </p>
      </LegalSection>

      <LegalSection title="7. მშობლის ვალდებულებები">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>აკადემიას წარუდგინოს ბავშვის სამედიცინო ცნობა, რომ ბავშვს შეუძლია ფეხბურთის ვარჯიში.</li>
          <li>დროულად შეატყობინოს მწვრთნელს ან ადმინისტრაციას ბავშვის ჯანმრთელობის ცვლილებების შესახებ.</li>
          <li>დროულად გადაიხადოს ყოველთვიური საწევრო.</li>
        </ul>
      </LegalSection>

      <LegalSection title="8. ცვლილებები">
        <p>
          აკადემიამ შეიძლება შეცვალოს ფასები, განრიგი ან ეს პირობები. ფასის ცვლილების შესახებ წინასწარ
          გაცნობებთ; ცვლილება არ ეხება უკვე გადახდილ თვეს. მოქმედი ვერსია ყოველთვის ამ გვერდზეა.
        </p>
      </LegalSection>

      <LegalSection title="9. პერსონალური მონაცემები">
        <p>
          როგორ ვამუშავებთ თქვენს და ბავშვის მონაცემებს, აღწერილია{' '}
          <Link href="/privacy" className={link}>კონფიდენციალურობის პოლიტიკაში</Link>.
        </p>
      </LegalSection>

      <LegalSection title="10. დავები და კანონმდებლობა">
        <p>
          ამ პირობებზე ვრცელდება საქართველოს კანონმდებლობა. პრობლემის შემთხვევაში ჯერ დაგვიკავშირდით —
          შევეცდებით საკითხის მოლაპარაკებით მოგვარებას; შეუთანხმებლობისას დავა განიხილება საქართველოს სასამართლოში.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
