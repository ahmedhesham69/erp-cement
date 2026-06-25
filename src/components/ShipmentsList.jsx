import React, { useState } from 'react';
import { 
  Truck, ArrowRight, Edit, CheckCircle2, Navigation, 
  MapPin, DollarSign, RefreshCw, X, AlertTriangle 
} from 'lucide-react';
import { updateLoadingStatus, updateLoadingRedirection } from '../services/db';

export default function ShipmentsList({ loadings, traders, quotas, onDataChanged, t, lang }) {
  const [filter, setFilter] = useState('All');
  const [redirectingLoading, setRedirectingLoading] = useState(null);
  const [redirectionData, setRedirectionData] = useState({
    trader_id: '',
    destination: '',
    selling_price_ton: ''
  });
  
  const [actionError, setActionError] = useState('');
  const [processingId, setProcessingId] = useState(null);

  // Status Filter Logic
  const filteredLoadings = loadings.filter(l => {
    if (filter === 'All') return true;
    return l.status === filter;
  });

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

  const getQuotaDescription = (quotaId) => {
    const q = quotas.find(item => item.quota_id === quotaId);
    if (!q) return t('unknownQuota');
    return `${getFactoryShort(q.source_location)} - ${t('gradeLabel')} ${q.grade}`;
  };

  const getTraderName = (traderId) => {
    const tItem = traders.find(item => item.trader_id === traderId);
    return tItem ? tItem.trader_name : t('unknownTrader');
  };

  // 1. Dispatch action: Draft -> In_Transit
  const handleDispatch = async (loadingId) => {
    setActionError('');
    setProcessingId(loadingId);
    try {
      await updateLoadingStatus(loadingId, 'In_Transit');
      onDataChanged();
    } catch (err) {
      setActionError(err.message || t('failedToRedirect'));
    } finally {
      setProcessingId(null);
    }
  };

  // 2. Open Redirection Modal
  const openRedirectionModal = (loading) => {
    setRedirectingLoading(loading);
    setRedirectionData({
      trader_id: loading.trader_id,
      destination: loading.destination,
      selling_price_ton: loading.selling_price_ton
    });
    setActionError('');
  };

  // 3. Submit Redirection Details
  const handleRedirectSubmit = async (e) => {
    e.preventDefault();
    if (!redirectionData.trader_id || !redirectionData.destination.trim() || !redirectionData.selling_price_ton) {
      return setActionError(t('fillAllFieldsErr'));
    }

    setProcessingId(redirectingLoading.loading_id);
    try {
      await updateLoadingRedirection(
        redirectingLoading.loading_id,
        redirectionData.trader_id,
        redirectionData.destination,
        Number(redirectionData.selling_price_ton)
      );
      setRedirectingLoading(null);
      onDataChanged();
    } catch (err) {
      setActionError(err.message || t('failedToRedirect'));
    } finally {
      setProcessingId(null);
    }
  };

  // 4. Confirm Delivery Transaction: In_Transit -> Delivered
  const handleConfirmDelivery = async (loadingId) => {
    if (!window.confirm(t('confirmDeliveryPrompt'))) {
      return;
    }
    
    setActionError('');
    setProcessingId(loadingId);
    try {
      await updateLoadingStatus(loadingId, 'Delivered');
      onDataChanged();
    } catch (err) {
      setActionError(err.message || t('failedToConfirmDeliv'));
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusText = (status) => {
    if (status === 'Draft') return t('filterDraft');
    if (status === 'In_Transit') return t('filterInTransit');
    if (status === 'Delivered') return t('filterDelivered');
    return status;
  };

  return (
    <div className="glass-panel rounded-xl p-6 border border-slate-800 text-left rtl:text-right">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2 justify-start">
            <Truck className="w-5 h-5 text-indigo-400" />
            {t('shipmentDispatchRegistry')}
          </h2>
          <p className="text-xs text-slate-400">{t('shipmentDispatchDesc')}</p>
        </div>

        {/* Filter Controls */}
        <div className="flex bg-[#13192e] p-1 rounded-lg border border-slate-700/50 self-start sm:self-auto text-xs">
          {['All', 'Draft', 'In_Transit', 'Delivered'].map(status => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-3 py-1.5 font-medium rounded-md transition-all ${
                filter === status
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {status === 'All' ? t('filterAll') : getStatusText(status)}
            </button>
          ))}
        </div>
      </div>

      {/* Action Error Alerts */}
      {actionError && (
        <div className="mb-4 flex items-start gap-2 bg-rose-500/15 border border-rose-500/20 text-rose-400 p-3 rounded-lg text-sm">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Shipments List Grid */}
      {filteredLoadings.length === 0 ? (
        <div className="text-center py-10 text-slate-500 text-sm">
          {t('noShipmentsFound').replace('{filter}', filter === 'All' ? t('filterAll') : getStatusText(filter))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredLoadings.map(loading => {
            const isDraft = loading.status === 'Draft';
            const isInTransit = loading.status === 'In_Transit';
            const isDelivered = loading.status === 'Delivered';
            const isWorking = processingId === loading.loading_id;

            return (
              <div 
                key={loading.loading_id}
                className={`relative bg-[#0d1224] rounded-lg p-5 border transition-all ${
                  isDelivered 
                    ? 'border-emerald-500/20 bg-emerald-500/[0.01]' 
                    : isInTransit 
                      ? 'border-amber-500/20 bg-amber-500/[0.01]' 
                      : 'border-slate-800'
                }`}
              >
                {/* Upper Details Banner */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800/80 pb-3 mb-3">
                  <div className="flex items-center gap-2.5 flex-wrap justify-start">
                    <span className="text-sm font-bold text-slate-300">{loading.loading_id}</span>
                    <span className="text-slate-600">|</span>
                    <span className="text-xs text-slate-400">{loading.date}</span>
                    <span className="text-slate-600">|</span>
                    <span className="text-xs font-semibold text-indigo-400">{getQuotaDescription(loading.quota_id)}</span>
                  </div>

                  {/* Status Badge */}
                  <div>
                    <span className={
                      isDelivered 
                        ? 'status-badge-delivered' 
                        : isInTransit 
                          ? 'status-badge-intransit' 
                          : 'status-badge-draft'
                    }>
                      {getStatusText(loading.status)}
                    </span>
                  </div>
                </div>

                {/* Loading Content Body */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm mb-4 text-left rtl:text-right">
                  {/* Driver and Transport info */}
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wider block">{t('truckLogistics')}</span>
                    <p className="font-semibold text-slate-300">{loading.driver_name}</p>
                    <p className="text-xs text-slate-400">{loading.transport_office}</p>
                  </div>

                  {/* Weight Quantity */}
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wider block">{t('qtyLabel')}</span>
                    <p className="font-bold text-slate-200 text-base">{loading.qty_tons} {lang === 'ar' ? 'طن' : 'Tons'}</p>
                  </div>

                  {/* Route Destination */}
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wider block flex items-center gap-1 justify-start">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {t('destinationLabel')}
                    </span>
                    <p className="font-semibold text-slate-300">{loading.destination}</p>
                  </div>

                  {/* Trader Client */}
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wider block">{t('targetTraderBilling')}</span>
                    <p className="font-semibold text-slate-300">{getTraderName(loading.trader_id)}</p>
                    <p className="text-xs text-indigo-400 font-medium">
                      {loading.selling_price_ton} {lang === 'ar' ? 'ج.م/طن' : 'EGP/t'} &bull; {lang === 'ar' ? 'الإجمالي:' : 'Total:'} ${(loading.qty_tons * loading.selling_price_ton).toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
                    </p>
                  </div>
                </div>

                {/* Operations Footer (Controls) */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                  <div className="text-xs text-slate-500">
                    {isDelivered && (
                      <span className="flex items-center gap-1 text-emerald-400/90 font-medium justify-start">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        {t('deliveredFinalized')}
                      </span>
                    )}
                    {isInTransit && (
                      <span className="text-amber-400/90 font-medium block">
                        {t('onRoutePending')}
                      </span>
                    )}
                    {isDraft && (
                      <span className="text-slate-400 font-medium block">
                        {t('draftReadyDispatch')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Draft Actions */}
                    {isDraft && (
                      <button
                        onClick={() => handleDispatch(loading.loading_id)}
                        disabled={isWorking}
                        className="flex items-center gap-1 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 text-white rounded-md text-xs font-semibold shadow transition-all rtl:flex-row-reverse"
                      >
                        <span>{isWorking ? t('dispatchingBtn') : t('dispatchTruckBtn')}</span>
                        <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                      </button>
                    )}

                    {/* In Transit Actions */}
                    {isInTransit && (
                      <>
                        <button
                          onClick={() => openRedirectionModal(loading)}
                          disabled={isWorking}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60 rounded-md text-xs font-semibold transition-all"
                        >
                          <Edit className="w-3.5 h-3.5 text-indigo-400" />
                          {t('redirectTruckBtn')}
                        </button>

                        <button
                          onClick={() => handleConfirmDelivery(loading.loading_id)}
                          disabled={isWorking}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white rounded-md text-xs font-bold shadow transition-all"
                        >
                          {isWorking ? t('processing...') : t('confirmDeliveryBtn')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Redirection Modal */}
      {redirectingLoading && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0e1329] border border-slate-800 w-full max-w-md rounded-xl p-6 shadow-2xl relative text-left rtl:text-right">
            <button 
              onClick={() => setRedirectingLoading(null)}
              className="absolute ltr:right-4 rtl:left-4 top-4 text-slate-500 hover:text-slate-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <RefreshCw className="w-5 h-5 text-amber-400" />
              <div>
                <h3 className="text-base font-bold text-slate-100">{t('redirectCementLoadModal')}</h3>
                <p className="text-xs text-slate-400">{lang === 'ar' ? 'رقم الشحنة:' : 'Loading ID:'} {redirectingLoading.loading_id}</p>
              </div>
            </div>

            <p className="text-xs bg-amber-500/10 border border-amber-500/20 text-amber-400 p-3 rounded-lg mb-4">
              {t('redirectionNotice')}
            </p>

            <form onSubmit={handleRedirectSubmit} className="space-y-4">
              <div>
                <label className="input-label">{t('changeTargetTrader')}</label>
                <select
                  value={redirectionData.trader_id}
                  onChange={(e) => setRedirectionData(prev => ({ ...prev, trader_id: e.target.value }))}
                  className="select-field text-sm"
                  required
                >
                  {traders.map(tItem => (
                    <option key={tItem.trader_id} value={tItem.trader_id}>
                      {tItem.trader_name} ({getRegionName(tItem.region)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="input-label">{t('modifyDestinationSite')}</label>
                <input
                  type="text"
                  value={redirectionData.destination}
                  onChange={(e) => setRedirectionData(prev => ({ ...prev, destination: e.target.value }))}
                  className="input-field text-sm"
                  required
                />
              </div>

              <div>
                <label className="input-label">{t('modifySellingPrice')}</label>
                <div className="relative">
                  <span className="absolute ltr:left-3 rtl:right-3 top-2.5 text-slate-500 text-xs font-bold">{lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                  <input
                    type="number"
                    value={redirectionData.selling_price_ton}
                    onChange={(e) => setRedirectionData(prev => ({ ...prev, selling_price_ton: e.target.value }))}
                    className="input-field ltr:pl-11 rtl:pr-11 text-sm"
                    required
                  />
                </div>
              </div>

              {/* Estimate value comparison */}
              <div className="bg-slate-900/60 p-2.5 rounded text-[11px] text-slate-400 flex justify-between">
                <span>{t('originalInvoice')}</span>
                <span>{(redirectingLoading.qty_tons * redirectingLoading.selling_price_ton).toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                <span className="text-slate-600">|</span>
                <span>{t('newInvoice')}</span>
                <span className="text-indigo-400 font-semibold">
                  {(redirectingLoading.qty_tons * (Number(redirectionData.selling_price_ton) || 0)).toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRedirectingLoading(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition-colors"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={processingId === redirectingLoading.loading_id}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg shadow-lg hover:shadow-indigo-500/10 transition-colors"
                >
                  {processingId === redirectingLoading.loading_id ? t('redirectingBtn') : t('confirmRedirectionBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
