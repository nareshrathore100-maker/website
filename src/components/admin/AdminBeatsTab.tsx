import React, { useState } from 'react';
import {
  MapPin,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  X,
  Save,
  AlertTriangle,
  Calendar,
  Briefcase,
  Store,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Beat } from '../../types';
import { AdminVillageControlSection } from './AdminVillageControlSection';

export const AdminBeatsTab: React.FC = () => {
  const { beats, users, retailers, addBeat, updateBeat, deleteBeat } = useApp();
  const [subView, setSubView] = useState<'VILLAGES' | 'BEATS'>('VILLAGES');

  const salesmen = users.filter(u => u.role === 'SALESMAN');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingBeat, setEditingBeat] = useState<Beat | null>(null);
  const [deleteTargetBeat, setDeleteTargetBeat] = useState<Beat | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    dayOfWeek: 'MONDAY',
    assignedSalesmanId: salesmen[0]?.id || '',
    villagesStr: '',
  });

  const openAddModal = () => {
    setFormData({
      name: '',
      dayOfWeek: 'MONDAY',
      assignedSalesmanId: salesmen[0]?.id || '',
      villagesStr: 'रांझी, अधारताल, बिलहरी',
    });
    setShowAddModal(true);
  };

  const openEditModal = (b: Beat) => {
    setEditingBeat(b);
    setFormData({
      name: b.name,
      dayOfWeek: b.dayOfWeek,
      assignedSalesmanId: b.assignedSalesmanId,
      villagesStr: (b.villageList || []).join(', '),
    });
  };

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    const villages = formData.villagesStr
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    addBeat({
      name: formData.name.trim(),
      dayOfWeek: formData.dayOfWeek,
      assignedSalesmanId: formData.assignedSalesmanId,
      totalShops: 0,
      villageList: villages.length > 0 ? villages : ['Local Market'],
    });
    setShowAddModal(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBeat) return;

    const villages = formData.villagesStr
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    updateBeat(editingBeat.id, {
      name: formData.name.trim(),
      dayOfWeek: formData.dayOfWeek,
      assignedSalesmanId: formData.assignedSalesmanId,
      villageList: villages.length > 0 ? villages : editingBeat.villageList,
    });
    setEditingBeat(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTargetBeat) return;
    deleteBeat(deleteTargetBeat.id);
    setDeleteTargetBeat(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white rounded-2xl border border-slate-200 w-fit text-xs font-bold">
        <button
          type="button"
          onClick={() => setSubView('VILLAGES')}
          className={`px-4 py-2 rounded-xl cursor-pointer ${
            subView === 'VILLAGES' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Villages, Routes &amp; Live Market Plans
        </button>
        <button
          type="button"
          onClick={() => setSubView('BEATS')}
          className={`px-4 py-2 rounded-xl cursor-pointer ${
            subView === 'BEATS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Beat Schedules ({beats.length})
        </button>
      </div>

      {subView === 'VILLAGES' ? (
        <AdminVillageControlSection />
      ) : (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <MapPin className="w-5 h-5 text-indigo-600" />
            <span>बीट व दैनिक रूट प्रबंधन (Beats & Routes Control)</span>
          </h3>
          <p className="text-xs text-slate-500">
            दैनिक बीट शेड्यूल बनाएं, सेल्समैन असाइन करें व गाँवों का रूट तय करें (पूर्ण एडमिन अधिकार)
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
        >
          <Plus className="w-4 h-4" />
          <span>+ नई बीट बनाएं</span>
        </button>
      </div>

      {/* Beats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {beats.map(beat => {
          const salesman = users.find(u => u.id === beat.assignedSalesmanId);
          const beatRetailers = retailers.filter(r => r.beatId === beat.id);

          return (
            <div
              key={beat.id}
              className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 text-xs space-y-3 transition"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{beat.name}</h4>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                    दिन: {beat.dayOfWeek}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(beat)}
                    className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 transition"
                    title="एडिट करें"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTargetBeat(beat)}
                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                    title="हटाएं"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                <div className="flex items-center gap-2 text-slate-700">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    सेल्समैन: <strong>{salesman?.name || 'असाइन नहीं'}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2 text-slate-700">
                  <Store className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    कुल पंजीकृत स्टोर्स: <strong>{beatRetailers.length} दुकानें</strong>
                  </span>
                </div>
              </div>

              {beat.villageList && beat.villageList.length > 0 && (
                <div className="pt-2">
                  <span className="text-[10px] text-slate-400 font-bold block mb-1">गाँव / क्षेत्र:</span>
                  <div className="flex flex-wrap gap-1">
                    {beat.villageList.map((v: string, i: number) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[10px]"
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: ADD BEAT                                                         */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-sm">नई बीट व रूट बनाएं (Create New Beat)</h3>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNew} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">बीट का नाम (Beat Name) *</label>
                <input
                  type="text"
                  required
                  placeholder="उदा. पाटन - शहपुरा हाईवे रूट"
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">दैनिक वार (Day of Week) *</label>
                  <select
                    value={formData.dayOfWeek}
                    onChange={e => setFormData(prev => ({ ...prev, dayOfWeek: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="MONDAY">सोमवार (Monday)</option>
                    <option value="TUESDAY">मंगलवार (Tuesday)</option>
                    <option value="WEDNESDAY">बुधवार (Wednesday)</option>
                    <option value="THURSDAY">गुरुवार (Thursday)</option>
                    <option value="FRIDAY">शुक्रवार (Friday)</option>
                    <option value="SATURDAY">शनिवार (Saturday)</option>
                    <option value="SUNDAY">रविवार (Sunday)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">असाइंड सेल्समैन (Salesman)</label>
                  <select
                    value={formData.assignedSalesmanId}
                    onChange={e => setFormData(prev => ({ ...prev, assignedSalesmanId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-indigo-500"
                  >
                    {salesmen.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} (+91 {s.phone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">गाँवों की सूची (Comma separated)</label>
                <input
                  type="text"
                  placeholder="उदा. रांझी, बिलहरी, अधारताल, पनागर"
                  value={formData.villagesStr}
                  onChange={e => setFormData(prev => ({ ...prev, villagesStr: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow-xs transition flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>बीट सुरक्षित करें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: EDIT BEAT                                                        */}
      {/* ========================================================================= */}
      {editingBeat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-sm">बीट संपादित करें (Edit Beat)</h3>
              </div>
              <button onClick={() => setEditingBeat(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">बीट का नाम *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">दैनिक वार *</label>
                  <select
                    value={formData.dayOfWeek}
                    onChange={e => setFormData(prev => ({ ...prev, dayOfWeek: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="MONDAY">सोमवार (Monday)</option>
                    <option value="TUESDAY">मंगलवार (Tuesday)</option>
                    <option value="WEDNESDAY">बुधवार (Wednesday)</option>
                    <option value="THURSDAY">गुरुवार (Thursday)</option>
                    <option value="FRIDAY">शुक्रवार (Friday)</option>
                    <option value="SATURDAY">शनिवार (Saturday)</option>
                    <option value="SUNDAY">रविवार (Sunday)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">असाइंड सेल्समैन</label>
                  <select
                    value={formData.assignedSalesmanId}
                    onChange={e => setFormData(prev => ({ ...prev, assignedSalesmanId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-amber-500"
                  >
                    {salesmen.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} (+91 {s.phone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">गाँवों की सूची</label>
                <input
                  type="text"
                  value={formData.villagesStr}
                  onChange={e => setFormData(prev => ({ ...prev, villagesStr: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBeat(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black shadow-xs transition flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>अपडेट सुरक्षित करें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: DELETE CONFIRMATION                                              */}
      {/* ========================================================================= */}
      {deleteTargetBeat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold text-base text-slate-900">बीट हटाने की पुष्टि</h3>
            </div>
            <p className="text-xs text-slate-600">
              क्या आप सचमुच <strong>"{deleteTargetBeat.name}"</strong> को हटाना चाहते हैं?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteTargetBeat(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
              >
                रद्द करें
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs"
              >
                हाँ, बीट हटाएं
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
      )}
    </div>
  );
};
