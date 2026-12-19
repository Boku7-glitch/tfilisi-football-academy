'use client';

// Delivery, cancellation and refund policy, required by Bank of Georgia for online payments.
// DRAFT based on the academy's chosen rule (full refund before the paid month / first training,
// none after). Have it checked by the academy's management before relying on it.

import React from 'react';
import Link from 'next/link';
import LegalPage, { LegalSection } from '../../components/LegalPage';
import { COMPANY, companyDisplayName } from '../../lib/company';

const LAST_UPDATED = '20 დეკემბერი, 2026';

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="მიწოდების, გაუქმებისა და თანხის დაბრუნების პოლიტიკა"
      lastUpdated={LAST_UPDATED}
      intro={
        <p>
          ეს გვერდი აღწერს, როგორ გეწევათ ტფილისის საფეხბურთო აკადემიის ({companyDisplayName()}) მომსახურება
          ონლაინ გადახდის შემდეგ, როგორ შეგიძლიათ მისი გაუქმება და როდის გიბრუნდებათ გადახდილი თანხა.
        </p>
      }
    >
      <LegalSection title="1. რას იხდით">
        <p>
          ონლაინ იხდით ბავშვის ყოველთვიურ საწევრო გადასახადს არჩეულ ასაკობრივ ჯგუფში. ერთი გადახდა მოიცავს ერთი
          კალენდარული თვის ჯგუფურ ვარჯიშებს ჯგუფის განრიგის მიხედვით. ფასები ლარში (GEL) მითითებულია{' '}
          <Link href="/groups" className="text-blue-700 font-bold underline">ჯგუფების გვერდზე</Link> და{' '}
          <Link href="/terms#prices" className="text-blue-700 font-bold underline">წესებსა და პირობებში</Link>;
          ზუსტი თანხა ჩანს გადახდამდე და ბანკის გადახდის გვერდზე.
        </p>
        <p>
          ყოველი თვე ცალკე იხდება. ბარათიდან თანხის ავტომატური ჩამოჭრა არ ხდება.
        </p>
      </LegalSection>

      <LegalSection title="2. მომსახურების მიწოდება">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>ფიზიკური ნივთი არ იგზავნება: მომსახურება არის ვარჯიშები აკადემიის სავარჯიშო ლოკაციებზე.</li>
          <li>
            წარმატებული გადახდისთანავე გადახდილი თვე აისახება მშობლის პირად კაბინეტში, სადაც ხელმისაწვდომია
            ელექტრონული ქვითარი, ვარჯიშების განრიგი და მატჩები.
          </li>
          <li>
            ბავშვი ვარჯიშებში ერთვება ჯგუფის განრიგის მიხედვით. ჯგუფის დღეები, საათები, ლოკაცია და მწვრთნელი
            მითითებულია ჯგუფების გვერდზე და პირად კაბინეტში.
          </li>
          <li>
            თუ ვარჯიში აკადემიის მიზეზით ან ამინდის გამო ვერ ჩატარდა, შეძლებისდაგვარად ვაცნობებთ წინასწარ და
            ვთავაზობთ სხვა დროს.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. გაუქმება">
        <p>
          აკადემიაში წევრობის შეწყვეტა შეგიძლიათ ნებისმიერ დროს: დაგვიკავშირდით ტელეფონით ან ელ-ფოსტით (იხ. ქვემოთ).
          რადგან ყოველი თვე ცალკე იხდება, გაუქმების შემდეგ ახალი გადახდა აღარ მოგეთხოვებათ.
        </p>
      </LegalSection>

      <LegalSection title="4. თანხის დაბრუნება">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>სრული თანხა ბრუნდება</strong>, თუ გაუქმებას მოითხოვთ გადახდილი თვის დაწყებამდე, ან — თუ
            გადაიხადეთ უკვე დაწყებული თვისთვის — ამ თვეში ბავშვის პირველ ვარჯიშამდე.
          </li>
          <li>
            <strong>თანხა არ ბრუნდება</strong> იმ თვისთვის, რომელშიც ბავშვი უკვე დაესწრო ვარჯიშს. გაცდენილი
            ვარჯიშების საფასური ცალკე არ ანაზღაურდება.
          </li>
          <li>
            <strong>გამონაკლისები:</strong> ხანგრძლივი ავადმყოფობის ან ტრავმის შემთხვევაში (სამედიცინო ცნობით)
            აკადემია ინდივიდუალურად განიხილავს თანხის ნაწილობრივ დაბრუნებას ან მის გადატანას მომდევნო თვეზე.
          </li>
          <li>
            თუ აკადემია ვერ უზრუნველყოფს გადახდილ მომსახურებას (მაგ. ჯგუფი დაიხურა), დაგიბრუნდებათ თანხა
            მიუწოდებელი ვარჯიშების შესაბამისად.
          </li>
          <li>
            ერთი და იმავე თვის ორჯერ გადახდის ან ტექნიკური შეცდომის შემთხვევაში ზედმეტად გადახდილი თანხა სრულად
            დაგიბრუნდებათ.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="5. როგორ მოითხოვოთ თანხის დაბრუნება">
        <p>
          მოგვწერეთ <a href={`mailto:${COMPANY.email}`} className="text-blue-700 font-bold underline">{COMPANY.email}</a>{' '}
          ან დაგვირეკეთ <a href={COMPANY.phoneHref} className="text-blue-700 font-bold underline">{COMPANY.phone}</a>.
          მიუთითეთ მშობლის და ბავშვის სახელი, გადახდილი თვე და შეკვეთის ნომერი (იწყება „TFA-“-ით; ჩანს გადახდის
          შედეგის გვერდზე და ბანკის ამონაწერში).
        </p>
        <p>
          დადასტურებული თანხა ბრუნდება საქართველოს ბანკის მეშვეობით იმავე ბარათზე ან ანგარიშზე, რომლითაც
          გადაიხადეთ. თქვენს ანგარიშზე ასახვის დრო დამოკიდებულია ბარათის გამცემ ბანკზე.
        </p>
      </LegalSection>

      <LegalSection title="6. კონტაქტი">
        <p>
          {companyDisplayName()}
          <br />
          მისამართი: {COMPANY.address}
          <br />
          ტელეფონი: <a href={COMPANY.phoneHref} className="text-blue-700 font-bold underline">{COMPANY.phone}</a>
          <br />
          ელ-ფოსტა: <a href={`mailto:${COMPANY.email}`} className="text-blue-700 font-bold underline">{COMPANY.email}</a>
        </p>
      </LegalSection>
    </LegalPage>
  );
}
