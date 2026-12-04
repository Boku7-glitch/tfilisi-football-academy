'use client';

import React, { useState } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import AuthModal from '../../components/AuthModal';

export default function AcademyPage() {
    const [authModalOpen, setAuthModalOpen] = useState(false);

    const bases = [
        'ვაზისუბანი 172-ე საჯარო სკოლის მიმდებარე ტერიტორია',
        'ვარკეთილი 105-ე საჯარო სკოლის მიმდებარე ტერიტორია',
        'ვარკეთილი 180-ე საჯარო სკოლის მიმდებარე ტერიტორია',
        'ისანი',
    ];

    return (
        <div className="min-h-screen flex flex-col bg-white text-slate-900">
            <Navbar onOpenAuthModal={() => setAuthModalOpen(true)} />

            <main className="flex-1 bg-white animate-page-enter">
                {/* Page Header matching the screenshot style */}
                <section className="py-12 sm:py-16 bg-[#061325] text-white border-b border-slate-800">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <span className="inline-block px-3 py-1 rounded bg-blue-600 text-white text-[10px] sm:text-xs font-black uppercase tracking-widest mb-3">
              აკადემია
            </span>
                        <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                            ტფილისის აკადემია
                        </h1>
                    </div>
                </section>

                {/* Open editorial layout on clean white background with exact user text */}
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 divide-y divide-slate-200">
                    <section className="pb-10">
                        <p className="text-sm sm:text-base text-slate-700 leading-relaxed pl-4 border-l-4 border-blue-600">
                            ტფილისის აკადემია 2025 წელს დაარსდა. ჩვენი მიზანია, შევქმნათ პროფესიონალური და მეგობრული გარემო, სადაც ბავშვები ფეხბურთის სიყვარულთან ერთად მიიღებენ სწორ საფეხბურთო განათლებას, განივითარებენ უნარებს და გადადგამენ პირველ ნაბიჯებს დიდი მიზნებისკენ.
                        </p>
                    </section>

                    <section className="py-10">
                        <h2 className="text-xl sm:text-2xl font-black text-[#061325] mb-3 pl-4 border-l-4 border-blue-600">
                            ჩვენი აკადემია
                        </h2>
                        <p className="text-sm sm:text-base text-slate-700 leading-relaxed pl-4">
                            ჩვენთან ვარჯიშობენ 5-დან 12 წლამდე ბავშვები. სასწავლო პროცესი მოიცავს ტექნიკურ, ტაქტიკურ და ფიზიკურ მომზადებას, გუნდურ მუშაობასა და ინდივიდუალურ განვითარებას.
                        </p>
                    </section>

                    <section className="py-10">
                        <h2 className="text-xl sm:text-2xl font-black text-[#061325] mb-3 pl-4 border-l-4 border-blue-600">
                            ტურნირები და შეჯიბრებები
                        </h2>
                        <p className="text-sm sm:text-base text-slate-700 leading-relaxed pl-4">
                            ჩვენი ასაკობრივი გუნდები მონაწილეობენ თბილისის ლიგაში, ჯუნიორ ლიგაში, სასწავლო ლიგასა და სხვადასხვა საფეხბურთო ტურნირში. ასევე ვატარებთ ამხანაგურ და ოფიციალურ შეხვედრებს, რაც ბავშვებს სათამაშო გამოცდილებისა და განვითარების შესაძლებლობას აძლევს.
                        </p>
                    </section>

                    <section className="py-10">
                        <h2 className="text-xl sm:text-2xl font-black text-[#061325] mb-4 pl-4 border-l-4 border-blue-600">
                            ჩვენი სავარჯიშო ბაზები
                        </h2>
                        <ul className="space-y-2.5 text-sm sm:text-base text-slate-700 pl-4">
                            {bases.map((base) => (
                                <li key={base} className="flex items-start gap-2.5">
                                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                                    <span>{base}</span>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="pt-10">
                        <h2 className="text-xl sm:text-2xl font-black text-[#061325] mb-3 pl-4 border-l-4 border-blue-600">
                            ჩვენი მიზანი
                        </h2>
                        <p className="text-sm sm:text-base text-slate-900 font-medium leading-relaxed pl-4">
                            ჩვენ არ ვზრდით მხოლოდ ფეხბურთელებს ჩვენ ვზრდით დისციპლინირებულ, მიზანდასახულ და გუნდურ სულისკვეთებას მქონე მომავალ თაობას.
                        </p>
                    </section>
                </div>
            </main>

            <Footer />
            <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
        </div>
    );
}