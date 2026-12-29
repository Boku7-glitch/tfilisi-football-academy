'use client';

// Privacy policy. DRAFT written from what the site actually stores (see firestore.rules and
// src/context/AcademyContext.tsx). Have it checked by the academy's management / a lawyer, and add the
// legal entity's name and identification code, before relying on it.
// Keep it in step with the site: if you add analytics, online payments or new data fields, update this page.

import React, { useState } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import AuthModal from '../../components/AuthModal';

const LAST_UPDATED = '29 დეკემბერი, 2026';
const CONTACT_EMAIL = 'info@tfilisifa.ge';
const CONTACT_PHONE = '+995 568 93 94 53';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h2 className="text-lg sm:text-xl font-black text-slate-900">{title}</h2>
      <div className="space-y-2.5 text-sm text-slate-700 leading-relaxed">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  const [authModalOpen, setAuthModalOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar onOpenAuthModal={() => setAuthModalOpen(true)} />
      <main className="flex-1 animate-page-enter">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
          <header className="space-y-2 border-b border-slate-200 pb-6">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900">კონფიდენციალურობის პოლიტიკა</h1>
            <p className="text-xs text-slate-500">ბოლო განახლება: {LAST_UPDATED}</p>
            <p className="text-sm text-slate-700 leading-relaxed">
              ტფილისის საფეხბურთო აკადემია („აკადემია“, „ჩვენ“) პატივს სცემს თქვენს და თქვენი შვილის პირად ცხოვრებას.
              ეს გვერდი აღწერს, რა მონაცემებს ვაგროვებთ ვებსაიტის საშუალებით, რისთვის ვიყენებთ მათ და რა უფლებები გაქვთ
              საქართველოს კანონის „პერსონალურ მონაცემთა დაცვის შესახებ“ შესაბამისად.
            </p>
          </header>

          <Section title="1. რა მონაცემებს ვაგროვებთ">
            <p><strong>მშობლის / კანონიერი წარმომადგენლის ანგარიში:</strong> სახელი და გვარი, ელ-ფოსტა, ტელეფონის ნომერი და პაროლი. პაროლს ჩვენ ვერ ვხედავთ — მას დაშიფრულად ინახავს ავტორიზაციის სერვისი (Google Firebase).</p>
            <p><strong>მოთამაშე (ბავშვი):</strong> სახელი და გვარი, დაბადების წელი, ასაკობრივი ჯგუფი, მწვრთნელი და სავარჯიშო ლოკაცია, მაისურის ნომერი, პოზიცია, დასწრების მაჩვენებელი, სამედიცინო ცნობის არსებობა (მხოლოდ „კი/არა“ — თავად ცნობას არ ვინახავთ) და მწვრთნელის შენიშვნები.</p>
            <p><strong>განაცხადი საკონტაქტო გვერდიდან:</strong> ბავშვის სახელი, გვარი და დაბადების წელი, მშობლის სახელი და ტელეფონი, სასურველი ფილიალი და პროგრამა. ვიყენებთ მხოლოდ თქვენთან დასაკავშირებლად.</p>
            <p><strong>გადახდები:</strong> ყოველთვიური საფასური, გადახდის სტატუსი, თარიღი, მეთოდი (მაგ. Visa, Apple Pay), ბანკის ტრანზაქციისა და შეკვეთის ნომერი. ონლაინ გადახდა ხორციელდება საქართველოს ბანკის დაცულ გვერდზე: ბარათის ნომერს, ვადას და CVC კოდს შეიყვანთ უშუალოდ ბანკთან — ჩვენი საიტი მათ ვერ ხედავს და არ ინახავს.</p>
            <p><strong>ტექნიკური მონაცემები:</strong> შესვლის სესიის შესანარჩუნებლად ბრაუზერი ინახავს ავტორიზაციის ჩანაწერს. საიტის საჯარო შიგთავსის (სიახლეები, ჯგუფები, ლოკაციები) ასლი შეიძლება შეინახოს ბრაუზერის მეხსიერებაში სწრაფი ჩატვირთვისთვის. სარეკლამო ან თვალთვალის cookie-ებს არ ვიყენებთ. საიტის გაუმართაობისას შეცდომის ტექნიკური აღწერა (პერსონალური მონაცემების გარეშე) იგზავნება Sentry-ში, რათა ხარვეზი სწრაფად გამოვასწოროთ.</p>
          </Section>

          <Section title="2. რისთვის ვიყენებთ მონაცემებს">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>ბავშვის აკადემიაში რეგისტრაციისა და ჯგუფში განაწილებისთვის;</li>
              <li>პირადი კაბინეტის საჩვენებლად: განრიგი, მატჩები, გადახდები და ქვითრები;</li>
              <li>მშობელთან დასაკავშირებლად (ვარჯიშის ცვლილებები, მატჩები, გადახდის შეხსენებები);</li>
              <li>ანგარიშის უსაფრთხოებისთვის (მაგ. ელ-ფოსტის დადასტურება, შესვლის შეტყობინება).</li>
            </ul>
            <p>მონაცემებს არ ვყიდით, არ ვიყენებთ რეკლამისთვის და არ გადავცემთ მესამე პირებს, გარდა ქვემოთ ჩამოთვლილი ტექნიკური მომწოდებლებისა.</p>
          </Section>

          <Section title="3. ვის აქვს წვდომა">
            <p>მშობელი ხედავს მხოლოდ საკუთარი შვილის მონაცემებს. აკადემიის მწვრთნელები და ადმინისტრაცია ხედავენ მოთამაშეების მონაცემებს სამუშაოდ საჭირო მოცულობით.</p>
            <p>საიტის მუშაობისთვის ვიყენებთ შემდეგ მომწოდებლებს, რომლებიც მონაცემებს ჩვენი დავალებით ამუშავებენ:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>Google Firebase</strong> — ანგარიშები და მონაცემთა ბაზა;</li>
              <li><strong>Vercel</strong> — საიტის ჰოსტინგი;</li>
              <li><strong>სს „საქართველოს ბანკი“</strong> — ონლაინ გადახდების დამუშავება (ბანკი იღებს მხოლოდ გადახდისთვის საჭირო ინფორმაციას: თანხას, დანიშნულებას და შეკვეთის ნომერს);</li>
              <li><strong>Google Gmail</strong> — სისტემური ელ-წერილების გაგზავნა;</li>
              <li><strong>Sentry</strong> — საიტის ტექნიკური შეცდომების აღრიცხვა (შეცდომის აღწერა, გვერდი, ბრაუზერი და მოწყობილობის ტიპი; სახელს, ელ-ფოსტას და IP მისამართს არ ვუგზავნით).</li>
            </ul>
            <p>ამ კომპანიების სერვერები შეიძლება მდებარეობდეს საქართველოს ფარგლებს გარეთ (მაგ. ევროკავშირში ან აშშ-ში).</p>
          </Section>

          <Section title="4. რამდენ ხანს ვინახავთ">
            <p>მონაცემებს ვინახავთ, სანამ ბავშვი აკადემიის წევრია. წევრობის შეწყვეტის შემდეგ, მოთხოვნის შემთხვევაში, მონაცემებს ვშლით, გარდა იმ ჩანაწერებისა (მაგ. გადახდები), რომელთა შენახვასაც კანონი გვავალდებულებს.</p>
          </Section>

          <Section title="5. თქვენი უფლებები">
            <p>გაქვთ უფლება მოითხოვოთ თქვენი და თქვენი შვილის მონაცემების ნახვა, ასლის მიღება, შესწორება ან წაშლა, ასევე გამოიხმოთ თანხმობა. მოთხოვნისთვის დაგვიკავშირდით:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>ელ-ფოსტა: <a className="text-blue-700 font-bold hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
              <li>ტელეფონი: <a className="text-blue-700 font-bold hover:underline" href={`tel:${CONTACT_PHONE.replace(/\s/g, '')}`}>{CONTACT_PHONE}</a></li>
            </ul>
            <p>თუ მიიჩნევთ, რომ თქვენი უფლებები დაირღვა, შეგიძლიათ მიმართოთ საქართველოს პერსონალურ მონაცემთა დაცვის სამსახურს.</p>
          </Section>

          <Section title="6. ბავშვების მონაცემები">
            <p>ბავშვის მონაცემებს საიტზე შეიყვანს მხოლოდ მშობელი ან კანონიერი წარმომადგენელი, ან აკადემიის თანამშრომელი მშობლის თანხმობით.</p>
          </Section>

          <Section title="7. ცვლილებები">
            <p>ამ პოლიტიკის განახლების შემთხვევაში, ახალი ვერსია გამოქვეყნდება ამ გვერდზე, განახლების თარიღის მითითებით.</p>
          </Section>
        </article>
      </main>
      <Footer />
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
