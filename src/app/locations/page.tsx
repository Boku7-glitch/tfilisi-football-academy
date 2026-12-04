'use client';

import React, { useState } from 'react';
import Navbar from '../../components/Navbar';
import LocationsSection from '../../components/LocationsSection';
import Footer from '../../components/Footer';
import AuthModal from '../../components/AuthModal';

export default function LocationsPage() {
    const [authModalOpen, setAuthModalOpen] = useState(false);

    return (
        <div className="min-h-screen flex flex-col bg-white text-slate-900">
            <Navbar onOpenAuthModal={() => setAuthModalOpen(true)} />
            <main className="flex-1 animate-page-enter">
                <section className="py-12 sm:py-16 bg-[#061325] text-white border-b border-slate-800">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <span className="inline-block px-3 py-1 rounded bg-blue-600 text-white text-[10px] sm:text-xs font-black uppercase tracking-widest mb-3">
              ლოკაციები
            </span>
                        <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                            აკადემიის საფეხბურთო ცენტრები
                        </h1>
                    </div>
                </section>

                <LocationsSection />
            </main>
            <Footer />
            <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
        </div>
    );
}