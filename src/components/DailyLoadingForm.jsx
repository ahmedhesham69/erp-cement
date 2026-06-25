import React, { useState } from 'react';
import { Truck, Calendar, User, UserCheck, ShieldAlert, Navigation, PlusCircle } from 'lucide-react';

export default function DailyLoadingForm({ quotas, traders, onSubmitSuccess, t, lang }) {
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    quota_id: '',
    driver_name: '',
    transport_office: '',
    qty_tons: '',
    destination: '',
    trader_id: '',
    selling_price_ton: '',
    status: 'Draft'
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Dynamic checks based on selected quota
  const selectedQuota = quotas.find(q => q.quota_id === formData.quota_id);
  const selectedTrader = traders.find(t => t.trader_id === formData.trader_id);

  // Pre-fill selling price if quota changes as a starting benchmark
  const handleQuotaChange = (e) => {
    const qId = e.target.value;
    const quota = quotas.find(q => q.quota_id === qId);
    setFormData(prev => ({
      ...prev,
      quota_id: qId,
      // Default selling price = cost price + 10% markup (user can adjust it)
      selling_price_ton: quota ? Math.round(quota.cost_price_ton * 1.1) : ''
    }));
    setError('');
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setError('');
  };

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

  const getFactoryShort = (name) => {
    if (lang === 'ar') {
      if (name.includes("Suez Cement Factory (Factory A)")) return "السويس (أ)";
      if (name.includes("Helwan Cement (Factory B)")) return "حلوان (ب)";
      if (name.includes("Alexandria Cement (Factory C)")) return "الإسكندرية (ج)";
      
      let arName = name.split(' ')[0];
      arName = arName.replace(/Suez/gi, "السويس");
      arName = arName.replace(/Helwan/gi, "حلوان");
      arName = arName.replace(/Alex/gi, "الإسكندرية");
      return arName;
    }
    return name.split(' ')[0];
  };

  const getRegionName = (reg) => {
    if (lang === 'ar') {
      if (reg === "Cairo") return "القاهرة";
      if (reg === "Alexandria") return "الإسكندرية";
      if (reg === "Giza") return "الجيزة";
    }
    return reg;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    // Basic Validation
    if (!formData.quota_id) return setError(t('selectQuotaErr'));
    if (!formData.trader_id) return setError(t('selectTraderErr'));
    if (!formData.qty_tons || Number(formData.qty_tons) <= 0) return setError(t('tonsPositiveErr'));
    if (!formData.selling_price_ton || Number(formData.selling_price_ton) <= 0) return setError(t('sellingPricePositiveErr'));
    if (!formData.driver_name.trim()) return setError(t('driverNameErr'));
    if (!formData.transport_office.trim()) return setError(t('transportOfficeErr'));
    if (!formData.destination.trim()) return setError(t('destinationErr'));

    // Quota Limit Warning/Block
    if (selectedQuota && Number(formData.qty_tons) > selectedQuota.remaining_tons) {
      const errText = t('exceedsQuotaErr')
        .replace('{qty}', formData.qty_tons)
        .replace('{limit}', selectedQuota.remaining_tons);
      return setError(errText);
    }

    setSubmitting(true);
    try {
      await onSubmitSuccess({
        ...formData,
        qty_tons: Number(formData.qty_tons),
        selling_price_ton: Number(formData.selling_price_ton)
      });
      
      setSuccess(true);
      // Reset form (keep date, transport office, and default empty states)
      setFormData(prev => ({
        ...prev,
        quota_id: '',
        driver_name: '',
        qty_tons: '',
        destination: '',
        trader_id: '',
        selling_price_ton: '',
        status: 'Draft'
      }));
      
      setTimeout(() => setSuccess(false), 4000);
    } catch (err) {
      setError(err.message || t('failedToSubmitLoading'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="glass-panel rounded-xl p-6 border border-slate-800">
      <div className="flex items-center gap-2 mb-5 border-b border-slate-800 pb-3">
        <div className="bg-indigo-600/10 p-2 rounded-lg">
          <Truck className="w-5 h-5 text-indigo-400" />
        </div>
        <div className="text-left rtl:text-right">
          <h2 className="text-lg font-bold text-slate-100">{t('logDailyShipment')}</h2>
          <p className="text-xs text-slate-400">{t('logDailyDesc')}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Errors / Success Alerts */}
        {error && (
          <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3 rounded-lg text-sm text-left rtl:text-right">
            <ShieldAlert className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-3 rounded-lg text-sm text-left rtl:text-right">
            <UserCheck className="w-4 h-4 flex-shrink-0" />
            <span>{t('shipmentLoggedSuccess')}</span>
          </div>
        )}

        {/* Date & Factory Quota Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left rtl:text-right">
          <div>
            <label className="input-label flex items-center gap-1.5 justify-start">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {t('loadingDate')}
            </label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleInputChange}
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="input-label">{t('selectQuotaAllocation')}</label>
            <select
              value={formData.quota_id}
              onChange={handleQuotaChange}
              className="select-field text-sm"
              required
            >
              <option value="">{t('chooseQuotaPlaceholder')}</option>
              {quotas.map(q => (
                <option key={q.quota_id} value={q.quota_id}>
                  {getFactoryShort(q.source_location)} - {q.grade} ({q.remaining_tons}{lang === 'ar' ? ' طن متبقي' : 't ' + t('leftLabel')} @ ${q.cost_price_ton}/{lang === 'ar' ? 'طن' : 't'})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Selected Quota Info Pane */}
        {selectedQuota && (
          <div className="bg-[#0b0e1a]/80 p-3 rounded-lg border border-slate-800 text-xs flex justify-between text-left rtl:text-right">
            <div>
              <span className="text-slate-500">{t('sourceLabel')}:</span> <span className="text-slate-300 font-medium">{getFactoryName(selectedQuota.source_location)}</span>
            </div>
            <div>
              <span className="text-slate-500">{t('gradeLabel')}:</span> <span className="text-slate-300 font-medium">{selectedQuota.grade}</span>
            </div>
            <div>
              <span className="text-slate-500">{lang === 'ar' ? 'الحصة المتبقية:' : 'Remaining Quota:'}</span> <span className={`font-bold ${selectedQuota.remaining_tons < 500 ? 'text-rose-400' : 'text-emerald-400'}`}>{selectedQuota.remaining_tons} {lang === 'ar' ? 'طن' : 'Tons'}</span>
            </div>
          </div>
        )}

        {/* Driver & Transport Office Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left rtl:text-right">
          <div>
            <label className="input-label flex items-center gap-1.5 justify-start">
              <User className="w-3.5 h-3.5 text-slate-400" />
              {t('driverFullName')}
            </label>
            <input
              type="text"
              name="driver_name"
              placeholder={t('driverPlaceholder')}
              value={formData.driver_name}
              onChange={handleInputChange}
              className="input-field text-sm"
              required
            />
          </div>

          <div>
            <label className="input-label">{t('transportOffice')}</label>
            <input
              type="text"
              name="transport_office"
              placeholder={t('transportPlaceholder')}
              value={formData.transport_office}
              onChange={handleInputChange}
              className="input-field text-sm"
              required
            />
          </div>
        </div>

        {/* Weight & Destination Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left rtl:text-right">
          <div>
            <label className="input-label">{t('quantityWeightTons')}</label>
            <input
              type="number"
              name="qty_tons"
              placeholder={lang === 'ar' ? 'مثال: 25' : 'e.g. 25'}
              min="1"
              value={formData.qty_tons}
              onChange={handleInputChange}
              className="input-field text-sm"
              required
            />
          </div>

          <div>
            <label className="input-label flex items-center gap-1.5 justify-start">
              <Navigation className="w-3.5 h-3.5 text-slate-400" />
              {t('destinationSiteStore')}
            </label>
            <input
              type="text"
              name="destination"
              placeholder={t('destinationPlaceholder')}
              value={formData.destination}
              onChange={handleInputChange}
              className="input-field text-sm"
              required
            />
          </div>
        </div>

        {/* Trader & Selling Price Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left rtl:text-right">
          <div>
            <label className="input-label">{t('targetTraderBilled')}</label>
            <select
              name="trader_id"
              value={formData.trader_id}
              onChange={handleInputChange}
              className="select-field text-sm"
              required
            >
              <option value="">{t('selectTraderPlaceholder')}</option>
              {traders.map(tItem => (
                <option key={tItem.trader_id} value={tItem.trader_id}>
                  {tItem.trader_name} ({getRegionName(tItem.region)}) - {t('debtLabel')}: {tItem.current_balance.toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="input-label">{t('sellingPricePerTon')}</label>
            <div className="relative">
              <span className="absolute ltr:left-3 rtl:right-3 top-2.5 text-slate-500 text-xs font-bold">{lang === 'ar' ? 'ج.م' : 'EGP'}</span>
              <input
                type="number"
                name="selling_price_ton"
                placeholder={lang === 'ar' ? 'مثال: 85' : 'e.g. 85'}
                min="1"
                value={formData.selling_price_ton}
                onChange={handleInputChange}
                className="input-field ltr:pl-12 rtl:pr-12 text-sm"
                required
              />
            </div>
          </div>
        </div>

        {/* Estimated Value Banner */}
        {formData.qty_tons && formData.selling_price_ton && (
          <div className="bg-indigo-950/30 p-3 rounded-lg border border-indigo-900/40 text-xs flex justify-between items-center text-left rtl:text-right">
            <span className="text-slate-400">{t('estimatedInvoiceValue')}</span>
            <span className="text-sm font-bold text-indigo-400">
              {(Number(formData.qty_tons) * Number(formData.selling_price_ton)).toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 px-4 rounded-lg shadow-lg hover:shadow-indigo-500/20 active:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2 text-sm"
        >
          <PlusCircle className="w-5 h-5" />
          {submitting ? t('addingShipment') : t('logShipmentDraft')}
        </button>
      </form>
    </div>
  );
}
