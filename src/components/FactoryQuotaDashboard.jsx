import React, { useState } from 'react';
import { Factory, TrendingUp, Layers, CheckCircle2, AlertCircle, Plus, X } from 'lucide-react';
import { createQuota } from '../services/db';

export default function FactoryQuotaDashboard({ quotas, t, lang, onDataChanged }) {
  const [groupBy, setGroupBy] = useState('grade'); // 'grade' or 'factory'
  const [addModalOpen, setAddModalOpen] = useState(false);
  
  // New Quota Form State
  const [newQuota, setNewQuota] = useState({
    source_location: '',
    grade: '',
    packaging: '50kg Bags',
    total_allocated: '',
    cost_price_ton: ''
  });
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!quotas || quotas.length === 0) {
    return (
      <div className="glass-panel rounded-xl p-8 text-center text-slate-400">
        <AlertCircle className="w-12 h-12 mx-auto mb-3 text-slate-500" />
        <p>{t('noQuotasLoaded')}</p>
      </div>
    );
  }

  // Get unique grades and unique factories
  const grades = [...new Set(quotas.map(q => q.grade))];
  const factories = [...new Set(quotas.map(q => q.source_location))];

  // Helper to translate factory/source names
  const getFactoryName = (name) => {
    if (lang === 'ar') {
      let arName = name;
      arName = arName.replace(/Suez Cement Factory \(Factory A\)/gi, "مصنع أسمنت السويس (مصنع أ)");
      arName = arName.replace(/Helwan Cement \(Factory B\)/gi, "أسمنت حلوان (مصنع ب)");
      arName = arName.replace(/Alexandria Cement \(Factory C\)/gi, "أسمنت الإسكندرية (مصنع ج)");
      // General keyword replacements for custom names
      arName = arName.replace(/Suez/gi, "السويس");
      arName = arName.replace(/Helwan/gi, "حلوان");
      arName = arName.replace(/Alexandria/gi, "الإسكندرية");
      arName = arName.replace(/Alex/gi, "الإسكندرية");
      arName = arName.replace(/Cement/gi, "أسمنت");
      arName = arName.replace(/Factory/gi, "مصنع");
      return arName;
    }
    return name;
  };

  // Helper to translate packaging types
  const getPackagingName = (pkg) => {
    if (lang === 'ar') {
      if (pkg.includes("Bags")) return "أكياس 50 كجم";
      if (pkg.includes("Bulk")) return "سائب";
    }
    return pkg;
  };

  // Group data helper
  const groupedData = () => {
    if (groupBy === 'grade') {
      return grades.reduce((acc, grade) => {
        acc[grade] = quotas.filter(q => q.grade === grade);
        return acc;
      }, {});
    } else {
      return factories.reduce((acc, factory) => {
        acc[factory] = quotas.filter(q => q.source_location === factory);
        return acc;
      }, {});
    }
  };

  const handleOpenModal = () => {
    setNewQuota({
      source_location: '',
      grade: '',
      packaging: '50kg Bags',
      total_allocated: '',
      cost_price_ton: ''
    });
    setFormError('');
    setFormSuccess(false);
    setAddModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess(false);

    // Validation
    if (!newQuota.source_location.trim()) return setFormError(t('factoryNameErr'));
    if (!newQuota.grade.trim()) return setFormError(t('gradeErr'));
    if (!newQuota.packaging.trim()) return setFormError(t('packagingErr'));
    if (!newQuota.total_allocated || Number(newQuota.total_allocated) <= 0) return setFormError(t('allocationErr'));
    if (!newQuota.cost_price_ton || Number(newQuota.cost_price_ton) <= 0) return setFormError(t('costErr'));

    setSubmitting(true);
    try {
      // Create new quota via DB service
      await createQuota({
        source_location: newQuota.source_location,
        grade: newQuota.grade,
        packaging: newQuota.packaging,
        total_allocated: Number(newQuota.total_allocated),
        cost_price_ton: Number(newQuota.cost_price_ton),
        executed_tons: 0,
        remaining_tons: Number(newQuota.total_allocated)
      });

      setFormSuccess(true);
      if (onDataChanged) {
        onDataChanged(); // refresh dashboard metrics dynamically
      }
      setTimeout(() => {
        setAddModalOpen(false);
      }, 1500);
    } catch (err) {
      setFormError(err.message || 'Error creating quota.');
    } finally {
      setSubmitting(false);
    }
  };

  const data = groupedData();

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="text-left rtl:text-right">
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2 justify-start">
            <Factory className="w-5 h-5 text-indigo-400" />
            {t('factoryQuotaAnalytics')}
          </h2>
          <p className="text-sm text-slate-400">{t('factoryQuotaDesc')}</p>
        </div>

        {/* Toggle & Action Controls */}
        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          {/* Add Quota Button */}
          <button
            onClick={handleOpenModal}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white rounded-md transition-all shadow-md shadow-indigo-600/10"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('addQuotaBtn')}
          </button>

          {/* Grouping toggles */}
          <div className="flex bg-[#13192e] p-1 rounded-lg border border-slate-700/50">
            <button
              onClick={() => setGroupBy('grade')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                groupBy === 'grade'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {t('groupByGrade')}
            </button>
            <button
              onClick={() => setGroupBy('factory')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                groupBy === 'factory'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Factory className="w-3.5 h-3.5" />
              {t('groupByFactory')}
            </button>
          </div>
        </div>
      </div>

      {/* Grouped Comparative Panels */}
      <div className="grid grid-cols-1 gap-6">
        {Object.entries(data).map(([groupTitle, groupItems]) => (
          <div key={groupTitle} className="glass-panel rounded-xl p-5 border border-slate-800 text-left rtl:text-right">
            {/* Category Banner */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-indigo-300 flex items-center gap-2">
                {groupBy === 'grade' ? (
                  <>
                    <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded text-xs">
                      {t('gradeLabel')}
                    </span>
                    {groupTitle}
                  </>
                ) : (
                  <>
                    <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded text-xs">
                      {t('factoryLabel')}
                    </span>
                    {getFactoryName(groupTitle)}
                  </>
                )}
              </h3>
              <span className="text-xs text-slate-400">
                {groupItems.length} {groupItems.length === 1 ? t('activeQuota') : t('activeQuotas')}
              </span>
            </div>

            {/* Comparative Columns Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {groupItems.map((quota) => {
                const total = quota.total_allocated || 1;
                const executed = quota.executed_tons || 0;
                const remaining = quota.remaining_tons ?? (total - executed);
                const percentExecuted = Math.min(Math.round((executed / total) * 100), 100);
                const isCritical = remaining < (total * 0.1); // less than 10% left

                return (
                  <div 
                    key={quota.quota_id}
                    className="relative bg-[#0d1224] rounded-lg p-4 border border-slate-800 hover:border-slate-700/80 transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Card Title Info */}
                      <div className="flex justify-between items-start mb-3">
                        <div className="text-left rtl:text-right">
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            {groupBy === 'grade' ? getFactoryName(quota.source_location) : `${t('gradeLabel')}: ${quota.grade}`}
                          </p>
                          <p className="text-sm font-medium text-slate-300 mt-0.5">
                            {getPackagingName(quota.packaging)}
                          </p>
                        </div>
                        {isCritical ? (
                          <span className="flex items-center gap-1 bg-rose-500/15 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded-full text-[10px] font-bold animate-pulse">
                            <AlertCircle className="w-2.5 h-2.5" />
                            {t('lowQuota')}
                          </span>
                        ) : (
                          <span className="bg-slate-800 text-slate-400 px-2.5 py-0.5 rounded-full text-[10px] font-semibold">
                            {t('normalLabel')}
                          </span>
                        )}
                      </div>

                      {/* Pricing Tag */}
                      <div className="mb-4 text-left rtl:text-right">
                        <span className="text-xs text-slate-400">{t('costPerTon')} </span>
                        <span className="text-sm font-semibold text-slate-200">
                          {quota.cost_price_ton.toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
                        </span>
                      </div>

                      {/* Executed vs Remaining Progress bar */}
                      <div className="space-y-1.5 mb-4">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            {executed.toLocaleString()} {lang === 'ar' ? 'طن' : 't'} ({percentExecuted}%)
                          </span>
                          <span className={`${isCritical ? 'text-rose-400 font-bold' : 'text-slate-400'}`}>
                            {remaining.toLocaleString()} {lang === 'ar' ? 'طن متبقي' : `t ${t('remainingLabel')}`}
                          </span>
                        </div>
                        <div className="w-full bg-[#1e293b] h-2 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-500 ${
                              isCritical ? 'bg-rose-500' : 'bg-gradient-to-r from-indigo-500 to-emerald-500'
                            }`}
                            style={{ width: `${percentExecuted}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Numeric Summary Footer */}
                    <div className="flex justify-between items-center pt-3 border-t border-slate-800/80 mt-2 text-xs">
                      <div className="text-left rtl:text-right">
                        <span className="text-slate-500 block">{t('totalAllocation')}</span>
                        <span className="font-semibold text-slate-300">{quota.total_allocated.toLocaleString()} {lang === 'ar' ? 'طن' : 'Tons'}</span>
                      </div>
                      <div className="text-right rtl:text-left">
                        <span className="text-slate-500 block">{t('utilization')}</span>
                        <span className="font-semibold text-indigo-400 flex items-center gap-1 justify-end rtl:justify-start">
                          <TrendingUp className="w-3 h-3" />
                          {percentExecuted}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Add Quota Modal Form */}
      {addModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0e1329] border border-slate-800 w-full max-w-md rounded-xl p-6 shadow-2xl relative text-left rtl:text-right">
            <button 
              onClick={() => setAddModalOpen(false)}
              className="absolute ltr:right-4 rtl:left-4 top-4 text-slate-500 hover:text-slate-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <Factory className="w-5 h-5 text-indigo-400" />
              <div>
                <h3 className="text-base font-bold text-slate-100">{t('addQuotaTitle')}</h3>
                <p className="text-xs text-slate-400">{lang === 'ar' ? 'تخصيص خط إنتاج وحصص جديدة للمصانع' : 'Allocate new factories and product grades.'}</p>
              </div>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {formError && (
                <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 p-2.5 rounded-lg text-xs">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {formSuccess && (
                <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-2.5 rounded-lg text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{t('quotaCreatedSuccess')}</span>
                </div>
              )}

              {/* Factory Name */}
              <div>
                <label className="input-label">{t('factoryNameLabel')}</label>
                <input
                  type="text"
                  placeholder={t('factoryNamePlaceholder')}
                  value={newQuota.source_location}
                  onChange={(e) => setNewQuota(prev => ({ ...prev, source_location: e.target.value }))}
                  className="input-field text-sm"
                  required
                />
              </div>

              {/* Cement Grade & Packaging */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="input-label">{t('quotaGradeLabel')}</label>
                  <input
                    type="text"
                    placeholder={t('quotaGradePlaceholder')}
                    value={newQuota.grade}
                    onChange={(e) => setNewQuota(prev => ({ ...prev, grade: e.target.value }))}
                    className="input-field text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="input-label">{t('packagingLabel')}</label>
                  <select
                    value={newQuota.packaging}
                    onChange={(e) => setNewQuota(prev => ({ ...prev, packaging: e.target.value }))}
                    className="select-field text-sm"
                    required
                  >
                    <option value="50kg Bags">{lang === 'ar' ? 'أكياس 50 كجم' : '50kg Bags'}</option>
                    <option value="Bulk">{lang === 'ar' ? 'سائب' : 'Bulk'}</option>
                  </select>
                </div>
              </div>

              {/* Allocation Quantity & Cost Price */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="input-label">{t('totalAllocatedLabel')}</label>
                  <input
                    type="number"
                    placeholder={t('totalAllocatedPlaceholder')}
                    value={newQuota.total_allocated}
                    onChange={(e) => setNewQuota(prev => ({ ...prev, total_allocated: e.target.value }))}
                    className="input-field text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="input-label">{t('costPerTonLabel')}</label>
                  <input
                    type="number"
                    placeholder={t('costPerTonPlaceholder')}
                    value={newQuota.cost_price_ton}
                    onChange={(e) => setNewQuota(prev => ({ ...prev, cost_price_ton: e.target.value }))}
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition-colors"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg shadow-lg hover:shadow-indigo-500/10 transition-colors"
                >
                  {submitting ? (lang === 'ar' ? 'جاري الإنشاء...' : 'Creating...') : t('createQuotaBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
