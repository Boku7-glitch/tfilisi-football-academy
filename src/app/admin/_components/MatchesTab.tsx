'use client';

// Admin panel → "match & tournament scheduler" tab, with its "add match" window.
import React, { useState, useEffect } from 'react';
import { Users, Calendar, Plus, MapPin, Trash2, Edit } from 'lucide-react';
import { useAcademy, MatchEvent } from '../../../context/AcademyContext';

interface MatchesTabProps {
  showToast: (msg: string) => void;
}

export default function MatchesTab({ showToast }: MatchesTabProps) {
  const { currentUser, groups, locations, matchEvents, addMatchEvent, updateMatchEvent, deleteMatchEvent } = useAcademy();

  // New Match Modal state
  const [matchModalOpen, setMatchModalOpen] = useState(false);
  const [newMatchGroup, setNewMatchGroup] = useState(groups[0]?.id || '');
  const [newMatchType, setNewMatchType] = useState<'match' | 'tournament' | 'friendly'>('match');
  const [newMatchTitle, setNewMatchTitle] = useState('');
  const [newMatchOpponent, setNewMatchOpponent] = useState('');
  const [newMatchDate, setNewMatchDate] = useState('2026-12-25');
  const [newMatchTime, setNewMatchTime] = useState('14:00');
  const [newMatchVenue, setNewMatchVenue] = useState(
    locations[0] ? `${locations[0].name} (${locations[0].address})` : 'ვაზისუბანი (172-ე სკოლა)'
  );
  const [newMatchNotes, setNewMatchNotes] = useState('');

  useEffect(() => {
    // Today's date must be read in the browser: this page is pre-rendered at build time.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNewMatchDate(new Date().toISOString().split('T')[0]);
  }, []);

  // Handle Match Submit
  const handleCreateMatch = (e: React.FormEvent) => {
    e.preventDefault();
    const group = groups.find(g => g.id === newMatchGroup);
    if (!group) return;

    addMatchEvent({
      groupId: group.id,
      groupName: group.name,
      type: newMatchType,
      title: newMatchTitle || `${newMatchType === 'tournament' ? 'ტურნირი' : 'მატჩი'}: ${newMatchOpponent}`,
      opponent: newMatchOpponent,
      date: newMatchDate,
      time: newMatchTime,
      venue: newMatchVenue,
      notes: newMatchNotes,
      createdByCoachId: currentUser?.id || 'admin'
    });

    setMatchModalOpen(false);
    setNewMatchTitle('');
    setNewMatchOpponent('');
    setNewMatchNotes('');
    showToast(`✅ მატჩი/ტურნირი წარმატებით ჩაინიშნა და აისახა ${group.name}-ის ყველა ბავშვის კალენდარში!`);
  };

  return (
    <>
        <div className="space-y-6">
          
          {/* Header info */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-900 to-[#061325] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-sky-400 font-bold">
                სამწვრთნელო კალენდარი
              </span>
              <h3 className="text-base sm:text-lg font-black tracking-tight mt-0.5">
                მატჩებისა და ტურნირების დაგეგმვა
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                მწვრთნელის მიერ ჩანიშნული თამაშები ავტომატურად ისახება მოთამაშეებისა და მშობლების პირად კაბინეტებში.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMatchModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-600 active:scale-95 text-white font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-2 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>+ მატჩის / ტურნირის ჩანიშვნა</span>
            </button>
          </div>

          {/* Scheduled Matches Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {matchEvents.map((event) => (
              <div 
                key={event.id}
                className="rounded-2xl bg-white border border-slate-200 shadow-2xs hover:shadow-md transition-all p-4 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                      event.type === 'tournament' 
                        ? 'bg-amber-100 text-amber-900 border border-amber-300' 
                        : event.type === 'friendly' 
                          ? 'bg-purple-100 text-purple-900 border border-purple-300'
                          : 'bg-blue-100 text-blue-900 border border-blue-300'
                    }`}>
                      {event.type === 'tournament' ? '🏆 ტურნირი' : event.type === 'friendly' ? '🤝 ამხანაგური' : '⚽ ოფიციალური'}
                    </span>

                    {event.status === 'completed' ? (
                      <span className="text-[11px] font-bold text-emerald-600">დასრულებული</span>
                    ) : (
                      <span className="text-[11px] font-bold text-blue-600 animate-pulse">დაგეგმილი</span>
                    )}
                  </div>

                  <h4 className="font-black text-sm text-slate-900 leading-snug">
                    {event.title}
                  </h4>

                  <div className="text-xs font-extrabold text-slate-700 mt-1">
                    მეტოქე: <span className="text-blue-700">{event.opponent}</span>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="font-bold text-slate-900">{event.date} · {event.time}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">{event.venue}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-blue-800 font-semibold">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>{event.groupName}</span>
                    </div>
                  </div>

                  {event.notes && (
                    <p className="mt-2 text-[11px] text-slate-500 italic bg-amber-50/50 p-2 rounded-lg border border-amber-100">
                      {event.notes}
                    </p>
                  )}

                  {event.score && (
                    <div className="mt-2 text-xs font-black text-emerald-700 bg-emerald-50 p-1.5 rounded-lg text-center border border-emerald-200">
                      ანგარიში: {event.score}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const entered = prompt('შეიყვანეთ მატჩის საბოლოო ანგარიში (მაგ. 3 : 1 მოგება):', event.score || '2 : 0 (მოგება)');
                      if (entered !== null && entered.trim() !== '') {
                        updateMatchEvent(event.id, { status: 'completed', score: entered.trim() });
                        showToast(`⚽ ანგარიში (${entered.trim()}) აისახა კალენდარში!`);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-bold text-[11px] transition-colors flex items-center gap-1"
                  >
                    <Edit className="w-3 h-3" />
                    <span>{event.score ? 'ანგარიშის შეცვლა' : 'ანგარიშის შეყვანა'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('წაიშალოს ეს მატჩი?')) {
                        deleteMatchEvent(event.id);
                        showToast('მატჩი ამოღებულია კალენდრიდან.');
                      }
                    }}
                    className="text-slate-400 hover:text-red-600 transition-colors p-1"
                    title="წაშლა"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

        </div>
      {matchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md modal-backdrop-in">
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden modal-box-in">
            <div className="bg-[#061325] px-6 py-4 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-sky-400" />
                <h3 className="font-black text-base">ახალი მატჩის / ტურნირის ჩანიშვნა</h3>
              </div>
              <button aria-label="დახურვა"
                type="button"
                onClick={() => setMatchModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateMatch} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  ასაკობრივი ჯგუფი
                </label>
                <select
                  value={newMatchGroup}
                  onChange={(e) => setNewMatchGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-white"
                >
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>{g.name} ({g.coachName})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 [&>*]:min-w-0 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    ტიპი
                  </label>
                  <select
                    value={newMatchType}
                    onChange={(e) => setNewMatchType(e.target.value as MatchEvent["type"])}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-white"
                  >
                    <option value="match">ოფიციალური მატჩი</option>
                    <option value="tournament">ტურნირი</option>
                    <option value="friendly">ამხანაგური</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    მეტოქე გუნდი
                  </label>
                  <input
                    type="text"
                    value={newMatchOpponent}
                    onChange={(e) => setNewMatchOpponent(e.target.value)}
                    placeholder="მაგ. დინამო თბილისი"
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  სათაური / ტურნირის სახელი
                </label>
                <input
                  type="text"
                  value={newMatchTitle}
                  onChange={(e) => setNewMatchTitle(e.target.value)}
                  placeholder="მაგ. შემოდგომის თასი - 1/4 ფინალი"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 [&>*]:min-w-0 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    თარიღი
                  </label>
                  <input
                    type="date"
                    value={newMatchDate}
                    onChange={(e) => setNewMatchDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    დრო
                  </label>
                  <input
                    type="time"
                    value={newMatchTime}
                    onChange={(e) => setNewMatchTime(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  ლოკაცია / სტადიონი
                </label>
                <input
                  type="text"
                  value={newMatchVenue}
                  onChange={(e) => setNewMatchVenue(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  მწვრთნელის მითითებები ბავშვებისა და მშობლებისთვის
                </label>
                <textarea
                  value={newMatchNotes}
                  onChange={(e) => setNewMatchNotes(e.target.value)}
                  placeholder="შეკრების დრო, ფორმის ფერი, მოსატანი აღჭურვილობა..."
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMatchModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  გაუქმება
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm transition-all"
                >
                  ჩანიშვნა და სინქრონიზაცია
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
