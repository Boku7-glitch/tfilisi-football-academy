'use client';

import React, { useState } from 'react';
import Navbar from '../../components/Navbar';
import GroupsAndSchedule from '../../components/GroupsAndSchedule';
import Footer from '../../components/Footer';
import AuthModal from '../../components/AuthModal';
import BookingModal from '../../components/BookingModal';
import { AcademyGroup } from '../../context/AcademyContext';

export default function GroupsPage() {
    const [authModalOpen, setAuthModalOpen] = useState(false);
    const [bookingModalOpen, setBookingModalOpen] = useState(false);
    const [selectedGroup, setSelectedGroup] = useState<AcademyGroup | null>(null);

    const handleSelectGroup = (group: AcademyGroup) => {
        setSelectedGroup(group);
        setBookingModalOpen(true);
    };

    return (
        <div className="min-h-screen flex flex-col bg-white text-slate-900">
            <Navbar onOpenAuthModal={() => setAuthModalOpen(true)} />
            <main className="flex-1 animate-page-enter">
                <section className="py-12 sm:py-16 bg-[#061325] text-white border-b border-slate-800">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <span className="inline-block px-3 py-1 rounded bg-blue-600 text-white text-[10px] sm:text-xs font-black uppercase tracking-widest mb-3">
              ასაკობრივი გუნდები
            </span>
                        <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                            ჯგუფები / რეგისტრაცია
                        </h1>
                    </div>
                </section>

                <GroupsAndSchedule onSelectGroup={handleSelectGroup} />
            </main>
            <Footer />
            <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
            <BookingModal
                isOpen={bookingModalOpen}
                onClose={() => setBookingModalOpen(false)}
                group={selectedGroup}
            />
        </div>
    );
}