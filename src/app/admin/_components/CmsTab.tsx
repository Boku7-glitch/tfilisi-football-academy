'use client';

// Admin panel → website content (news, coaches, locations) tab.
import React, { useState, useEffect } from 'react';
import { Award, Plus, MapPin, Trash2, FileText } from 'lucide-react';
import { useAcademy, getCurrentBillingPeriod } from '../../../context/AcademyContext';

export type CmsSubTab = 'news' | 'coaches' | 'locations';

interface CmsTabProps {
  cmsSubTab: CmsSubTab;
  setCmsSubTab: (tab: CmsSubTab) => void;
  showToast: (msg: string) => void;
}

export default function CmsTab({ cmsSubTab, setCmsSubTab, showToast }: CmsTabProps) {
  const { news, coaches, locations, addNewsItem, deleteNewsItem, addCoach, deleteCoach, addLocation, deleteLocation } = useAcademy();

  // CMS: News form state
  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState('ტურნირი');
  const [newsDate, setNewsDate] = useState('1 დეკემბერი, 2026');
  const [newsImage, setNewsImage] = useState('https://images.unsplash.com/photo-1518604666860-9ed391f76460?q=80&w=1000&auto=format&fit=crop');
  const [newsExcerpt, setNewsExcerpt] = useState('');
  const [newsContent, setNewsContent] = useState('');

  // CMS: Coach form state
  const [coachNameInput, setCoachNameInput] = useState('');
  const [coachRoleInput, setCoachRoleInput] = useState('ასაკობრივი ჯგუფის მწვრთნელი');
  const [coachLicenseInput, setCoachLicenseInput] = useState('UEFA B License');
  const [coachExpInput, setCoachExpInput] = useState('8+ წელი');
  const [coachSpecInput, setCoachSpecInput] = useState('ტექნიკური მომზადება და ტაქტიკა');
  const [coachDaysInput, setCoachDaysInput] = useState('ორშ, ოთხ, პარ');

  // CMS: Location form state
  const [locNameInput, setLocNameInput] = useState('');
  const [locAddressInput, setLocAddressInput] = useState('');
  const [locPitchesInput, setLocPitchesInput] = useState('2 მოედანი (საბავშვო და სტანდარტული)');
  const [locDescInput, setLocDescInput] = useState('');

  useEffect(() => {
    const period = getCurrentBillingPeriod();
    // Today's date must be read in the browser: this page is pre-rendered at build time.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNewsDate(`${new Date().getDate()} ${period.month}, ${period.year}`);
  }, []);

  // CMS Handlers
  const handleAddNews = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsTitle.trim()) return;
    addNewsItem({
      title: newsTitle.trim(),
      category: newsCategory,
      date: newsDate,
      image: newsImage || 'https://images.unsplash.com/photo-1518604666860-9ed391f76460?q=80&w=1000&auto=format&fit=crop',
      excerpt: newsExcerpt.trim() || newsTitle.trim(),
      content: newsContent.trim() || newsExcerpt.trim(),
      readTime: '3 წთ წასაკითხი'
    });
    setNewsTitle('');
    setNewsExcerpt('');
    setNewsContent('');
    showToast('📰 სიახლე წარმატებით გამოქვეყნდა საიტზე!');
  };

  const handleAddCoach = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachNameInput.trim()) return;
    addCoach({
      name: coachNameInput.trim(),
      role: coachRoleInput.trim(),
      license: coachLicenseInput.trim(),
      experience: coachExpInput.trim(),
      specialty: coachSpecInput.trim(),
      availableDays: coachDaysInput.trim() || 'ორშ, ოთხ, პარ'
    });
    setCoachNameInput('');
    showToast('👨‍🏫 მწვრთნელის პროფილი წარმატებით დაემატა საიტზე!');
  };

  const handleAddLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!locNameInput.trim()) return;
    addLocation({
      name: locNameInput.trim(),
      address: locAddressInput.trim(),
      pitches: locPitchesInput.trim() || '1 სტანდარტული მოედანი',
      description: locDescInput.trim() || 'თანამედროვე სავარჯიშო ინფრასტრუქტურა და უსაფრთხო გარემო.'
    });
    setLocNameInput('');
    setLocAddressInput('');
    setLocDescInput('');
    showToast('📍 ახალი სავარჯიშო ცენტრი წარმატებით დაემატა საიტზე!');
  };

  return (
          <div className="space-y-6">
            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-black text-base text-slate-900">
                    კონტენტის მართვის სისტემა (CMS)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    სიახლეების, ფოტოების, მწვრთნელებისა და საფეხბურთო ცენტრების პირდაპირი მართვა საჯარო ვებგვერდისთვის.
                  </p>
                </div>

                {/* CMS Sub-tabs */}
                <div className="grid grid-cols-3 sm:flex sm:items-center gap-1 sm:gap-1.5 bg-slate-100 p-1 rounded-xl w-full sm:w-auto sm:self-start">
                  <button
                    type="button"
                    onClick={() => setCmsSubTab('news')}
                    className={`px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-black transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center leading-tight ${
                      cmsSubTab === 'news' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>სიახლეები ({news.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCmsSubTab('coaches')}
                    className={`px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-black transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center leading-tight ${
                      cmsSubTab === 'coaches' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>მწვრთნელები ({coaches.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCmsSubTab('locations')}
                    className={`px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-black transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center leading-tight ${
                      cmsSubTab === 'locations' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>ლოკაციები ({locations.length})</span>
                  </button>
                </div>
              </div>

              {/* SUB-TAB 1: NEWS CMS */}
              {cmsSubTab === 'news' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form onSubmit={handleAddNews} className="lg:col-span-5 bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3.5 h-fit">
                    <div className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-blue-600" />
                      <span>ახალი სიახლის / რეპორტაჟის დამატება</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">სათაური *</label>
                      <input
                        type="text"
                        value={newsTitle}
                        onChange={(e) => setNewsTitle(e.target.value)}
                        required
                        placeholder="მაგ. ტფილისი U-11-მა თბილისის თასი მოიგო"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <div className="grid grid-cols-2 [&>*]:min-w-0 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">კატეგორია</label>
                        <select
                          value={newsCategory}
                          onChange={(e) => setNewsCategory(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                        >
                          <option value="ტურნირი">ტურნირი</option>
                          <option value="აკადემია">აკადემია</option>
                          <option value="ინფრასტრუქტურა">ინფრასტრუქტურა</option>
                          <option value="სელექცია">სელექცია</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">თარიღი</label>
                        <input
                          type="text"
                          value={newsDate}
                          onChange={(e) => setNewsDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">ფოტოს URL</label>
                      <input
                        type="url"
                        value={newsImage}
                        onChange={(e) => setNewsImage(e.target.value)}
                        placeholder="https://..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">მოკლე აღწერა (Excerpt) *</label>
                      <textarea
                        value={newsExcerpt}
                        onChange={(e) => setNewsExcerpt(e.target.value)}
                        required
                        rows={2}
                        placeholder="მოკლე ანონსი მთავარი გვერდისთვის..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">სრული სტატიის ტექსტი</label>
                      <textarea
                        value={newsContent}
                        onChange={(e) => setNewsContent(e.target.value)}
                        rows={4}
                        placeholder="სტატიის სრული ტექსტი..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-sm transition-all"
                    >
                      სიახლის გამოქვეყნება
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-3">
                    <div className="text-xs font-black uppercase text-slate-500">გამოქვეყნებული სიახლეები ({news.length})</div>
                    {news.map((item) => (
                      <div key={item.id} className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 hover:border-blue-300 transition-all">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* News photos can be any URL an admin pastes in, so they are not run through next/image. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.image} alt={item.title} className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-100" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">{item.category}</span>
                              <span className="text-[10px] text-slate-400 whitespace-nowrap">{item.date}</span>
                            </div>
                            <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate mt-0.5">{item.title}</h4>
                            <p className="text-[11px] text-slate-500 truncate">{item.excerpt}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('წაიშალოს ეს სიახლე?')) {
                              deleteNewsItem(item.id);
                              showToast('სიახლე წაიშალა.');
                            }
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                          title="წაშლა"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SUB-TAB 2: COACHES CMS */}
              {cmsSubTab === 'coaches' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form onSubmit={handleAddCoach} className="lg:col-span-5 bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3.5 h-fit">
                    <div className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-blue-600" />
                      <span>ახალი მწვრთნელის დამატება</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">სახელი, გვარი *</label>
                      <input
                        type="text"
                        value={coachNameInput}
                        onChange={(e) => setCoachNameInput(e.target.value)}
                        required
                        placeholder="მაგ. ლევან კობიაშვილი"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <div className="grid grid-cols-2 [&>*]:min-w-0 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">პოზიცია / როლი</label>
                        <input
                          type="text"
                          value={coachRoleInput}
                          onChange={(e) => setCoachRoleInput(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">ლიცენზია</label>
                        <input
                          type="text"
                          value={coachLicenseInput}
                          onChange={(e) => setCoachLicenseInput(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 [&>*]:min-w-0 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">გამოცდილება</label>
                        <input
                          type="text"
                          value={coachExpInput}
                          onChange={(e) => setCoachExpInput(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">სპეციალიზაცია</label>
                        <input
                          type="text"
                          value={coachSpecInput}
                          onChange={(e) => setCoachSpecInput(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">სავარჯიშო დღეები (ინდივიდუალური)</label>
                      <input
                        type="text"
                        value={coachDaysInput}
                        onChange={(e) => setCoachDaysInput(e.target.value)}
                        placeholder="მაგ. ორშ, ოთხ, პარ"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-sm transition-all"
                    >
                      მწვრთნელის დამატება
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-3">
                    <div className="text-xs font-black uppercase text-slate-500">სამწვრთნელო შტაბი ({coaches.length})</div>
                    {coaches.map((c) => (
                      <div key={c.id} className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 hover:border-blue-300 transition-all">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-blue-700 text-white font-black text-xs flex items-center justify-center shrink-0">
                            {c.name.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-xs sm:text-sm text-slate-900">{c.name}</h4>
                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">{c.license}</span>
                            </div>
                            <div className="text-[11px] text-slate-600 font-medium">{c.role} · {c.experience}</div>
                            <div className="text-[10px] text-slate-400 truncate">{c.specialty} · {c.availableDays}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`წაიშალოს მწვრთნელი ${c.name}?`)) {
                              deleteCoach(c.id);
                              showToast('მწვრთნელი წაიშალა.');
                            }
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                          title="წაშლა"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SUB-TAB 3: LOCATIONS CMS */}
              {cmsSubTab === 'locations' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form onSubmit={handleAddLocation} className="lg:col-span-5 bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3.5 h-fit">
                    <div className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-blue-600" />
                      <span>ახალი ფილიალის / ლოკაციის დამატება</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">ცენტრის დასახელება *</label>
                      <input
                        type="text"
                        value={locNameInput}
                        onChange={(e) => setLocNameInput(e.target.value)}
                        required
                        placeholder="მაგ. დიღმის საწვრთნელი ბაზა"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">ზუსტი მისამართი *</label>
                      <input
                        type="text"
                        value={locAddressInput}
                        onChange={(e) => setLocAddressInput(e.target.value)}
                        required
                        placeholder="მაგ. აღმაშენებლის ხეივანი #12"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">მოედნების რაოდენობა / ტიპი</label>
                      <input
                        type="text"
                        value={locPitchesInput}
                        onChange={(e) => setLocPitchesInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">ინფრასტრუქტურის აღწერა</label>
                      <textarea
                        value={locDescInput}
                        onChange={(e) => setLocDescInput(e.target.value)}
                        rows={3}
                        placeholder="სტანდარტული ხელოვნურსაფარიანი მოედანი, გასახდელები..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-sm transition-all"
                    >
                      ფილიალის დამატება
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-3">
                    <div className="text-xs font-black uppercase text-slate-500">აქტიური საფეხბურთო ცენტრები ({locations.length})</div>
                    {locations.map((loc) => (
                      <div key={loc.id} className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 hover:border-blue-300 transition-all">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
                            <MapPin className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <h4 className="font-bold text-xs sm:text-sm text-slate-900 break-words">{loc.name}</h4>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">{loc.pitches}</span>
                            </div>
                            <div className="text-[11px] text-slate-600 truncate">{loc.address}</div>
                            <div className="text-[10px] text-slate-400 truncate">{loc.description}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`წაიშალოს ლოკაცია ${loc.name}?`)) {
                              deleteLocation(loc.id);
                              showToast('ლოკაცია წაიშალა.');
                            }
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                          title="წაშლა"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
  );
}
