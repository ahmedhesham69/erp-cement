import React, { useState, useEffect } from 'react';
import { 
  Users, CreditCard, DollarSign, ArrowDownRight, ArrowUpRight, 
  PlusCircle, Calendar, FileText, CheckCircle, ShieldAlert, X 
} from 'lucide-react';
import { getTraderTransactions, recordPayment } from '../services/db';

export default function TraderLedgerView({ traders, loadings, onDataChanged, t, lang }) {
  const [selectedTraderId, setSelectedTraderId] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [loadingTxs, setLoadingTxs] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  
  // Payment Form State
  const [paymentData, setPaymentData] = useState({
    amount: '',
    reference_id: ''
  });
  const [paymentError, setPaymentError] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const selectedTrader = traders.find(tItem => tItem.trader_id === selectedTraderId);

  // Fetch transactions when trader selection changes
  const fetchTransactions = async () => {
    if (!selectedTraderId) {
      setTransactions([]);
      return;
    }
    setLoadingTxs(true);
    try {
      const txList = await getTraderTransactions(selectedTraderId);
      setTransactions(txList);
    } catch (err) {
      console.error("Failed to load trader transactions:", err);
    } finally {
      setLoadingTxs(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [selectedTraderId, traders]); // re-fetch if traders list changes (e.g. balance updates)

  const handleOpenPaymentModal = () => {
    setPaymentData({ amount: '', reference_id: '' });
    setPaymentError('');
    setPaymentSuccess(false);
    setPaymentModalOpen(true);
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setPaymentError('');
    setPaymentSuccess(false);

    const amt = Number(paymentData.amount);
    if (!amt || amt <= 0) {
      return setPaymentError(t('validPmtAmtErr'));
    }

    setSubmittingPayment(true);
    try {
      await recordPayment(selectedTraderId, amt, paymentData.reference_id);
      setPaymentSuccess(true);
      setTimeout(() => {
        setPaymentModalOpen(false);
        onDataChanged(); // Trigger parent reload
      }, 1500);
    } catch (err) {
      setPaymentError(err.message || t('failedToRecordPmt'));
    } finally {
      setSubmittingPayment(false);
    }
  };

  // Helper to format date nicely
  const formatDate = (isoString) => {
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Helper to find loading details for description
  const getLoadingDesc = (refId) => {
    const load = loadings.find(l => l.loading_id === refId);
    if (!load) return `${lang === 'ar' ? 'رقم الشحنة:' : 'Cement Loading ID:'} ${refId}`;
    return lang === 'ar'
      ? `شحنة ${load.qty_tons} طن إلى ${load.destination}`
      : `Shipment of ${load.qty_tons}t to ${load.destination}`;
  };

  const getRegionName = (reg) => {
    if (lang === 'ar') {
      if (reg === "Cairo") return "القاهرة";
      if (reg === "Alexandria") return "الإسكندرية";
      if (reg === "Giza") return "الجيزة";
    }
    return reg;
  };

  return (
    <div className="glass-panel rounded-xl p-6 border border-slate-800 text-left rtl:text-right">
      {/* Header and Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            {t('traderCreditLedger')}
          </h2>
          <p className="text-xs text-slate-400">{t('traderLedgerDesc')}</p>
        </div>

        {/* Dropdown selector */}
        <div className="w-full md:w-72">
          <select
            value={selectedTraderId}
            onChange={(e) => setSelectedTraderId(e.target.value)}
            className="select-field text-sm"
          >
            <option value="">{t('chooseTraderPlaceholder')}</option>
            {traders.map(tItem => (
              <option key={tItem.trader_id} value={tItem.trader_id}>
                {tItem.trader_name} ({getRegionName(tItem.region)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {!selectedTrader ? (
        /* Empty State */
        <div className="text-center py-12 text-slate-500 text-sm">
          {t('selectTraderPrompt')}
        </div>
      ) : (
        /* Trader Ledger Dashboard Grid */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT: Balance Summary Card */}
          <div className="lg:col-span-1 space-y-4">
            <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 to-[#0e142c] border border-slate-800 rounded-xl p-5 shadow-lg">
              {/* Glass decorative bubble */}
              <div className="absolute -right-10 -top-10 w-28 h-28 bg-indigo-500/10 rounded-full blur-xl pointer-events-none" />
              
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {t('rollingBalance')}
                </span>
                <CreditCard className="w-4 h-4 text-indigo-400" />
              </div>

              <div className="space-y-1">
                <p className="text-xs text-slate-500">{t('outstandingDebtDesc')}</p>
                <h3 className="text-3xl font-extrabold text-slate-100 tracking-tight">
                  {selectedTrader.current_balance.toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
                </h3>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-800/80 text-xs flex justify-between text-slate-400">
                <div>
                  <span className="text-slate-500 block">{t('regionLabel')}</span>
                  <span className="font-semibold text-slate-300">{getRegionName(selectedTrader.region)}</span>
                </div>
                <div className="text-right rtl:text-left">
                  <span className="text-slate-500 block">{t('traderStatus')}</span>
                  <span className={`font-semibold ${selectedTrader.current_balance > 100000 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {selectedTrader.current_balance > 100000 ? t('overLimit') : t('activeGood')}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Action Button */}
            <button
              onClick={handleOpenPaymentModal}
              className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 px-4 rounded-lg shadow-lg hover:shadow-emerald-500/10 active:bg-emerald-700 transition-all text-sm"
            >
              <PlusCircle className="w-4.5 h-4.5" />
              {t('recordCashPayment')}
            </button>
          </div>

          {/* RIGHT: Ledger timeline */}
          <div className="lg:col-span-2 space-y-4">
            <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2 justify-start">
              <FileText className="w-4 h-4 text-slate-400" />
              {t('ledgerTxHistory')}
            </h4>

            {loadingTxs ? (
              <div className="text-center py-10 text-slate-500 text-xs">
                {t('retrievingLedger')}
              </div>
            ) : transactions.length === 0 ? (
              <div className="text-center py-10 bg-slate-900/30 border border-slate-800 rounded-lg text-slate-500 text-xs">
                {t('noFinancialTx')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left rtl:text-right text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 font-semibold">
                      <th className="py-2.5">{t('dateCol')}</th>
                      <th className="py-2.5">{t('txTypeCol')}</th>
                      <th className="py-2.5">{t('refIdCol')}</th>
                      <th className="py-2.5">{t('descCol')}</th>
                      <th className="py-2.5 text-right rtl:text-left">{t('amountCol')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {transactions.map(tx => {
                      const isInflow = tx.type === 'Inflow';
                      return (
                        <tr key={tx.transaction_id} className="hover:bg-slate-900/20">
                          <td className="py-3 text-slate-400 font-medium">
                            {formatDate(tx.date)}
                          </td>
                          <td className="py-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold text-[10px] ${
                              isInflow 
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            }`}>
                              {isInflow ? (
                                <>
                                  <ArrowDownRight className="w-2.5 h-2.5" />
                                  {t('cementInflow')}
                                </>
                              ) : (
                                <>
                                  <ArrowUpRight className="w-2.5 h-2.5" />
                                  {t('cashPayment')}
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3 text-slate-300 font-semibold font-mono">
                            {tx.reference_id}
                          </td>
                          <td className="py-3 text-slate-400">
                            {isInflow ? getLoadingDesc(tx.reference_id) : t('cashSettlementReceipt')}
                          </td>
                          <td className={`py-3 text-right rtl:text-left font-bold text-sm ${
                            isInflow ? 'text-rose-400/90' : 'text-emerald-400'
                          }`}>
                            {isInflow ? '+' : '-'}{tx.amount.toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0e1329] border border-slate-800 w-full max-w-sm rounded-xl p-6 shadow-2xl relative text-left rtl:text-right">
            <button 
              onClick={() => setPaymentModalOpen(false)}
              className="absolute ltr:right-4 rtl:left-4 top-4 text-slate-500 hover:text-slate-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <DollarSign className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="text-base font-bold text-slate-100">{t('recordCashPaymentModal')}</h3>
                <p className="text-xs text-slate-400">{t('adjustLedgerFor')} {selectedTrader?.trader_name}</p>
              </div>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              {paymentError && (
                <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 p-2.5 rounded-lg text-xs">
                  <ShieldAlert className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                  <span>{paymentError}</span>
                </div>
              )}

              {paymentSuccess && (
                <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-2.5 rounded-lg text-xs">
                  <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{t('pmtLoggedSuccess')}</span>
                </div>
              )}

              <div>
                <label className="input-label">{t('pmtAmountUsd')}</label>
                <div className="relative">
                  <span className="absolute ltr:left-3 rtl:right-3 top-2.5 text-slate-500 text-xs font-bold">{lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                  <input
                    type="number"
                    placeholder={t('pmtAmountPlaceholder')}
                    value={paymentData.amount}
                    onChange={(e) => setPaymentData(prev => ({ ...prev, amount: e.target.value }))}
                    className="input-field ltr:pl-12 rtl:pr-12 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="input-label">{t('receiptRefId')}</label>
                <input
                  type="text"
                  placeholder={t('receiptRefPlaceholder')}
                  value={paymentData.reference_id}
                  onChange={(e) => setPaymentData(prev => ({ ...prev, reference_id: e.target.value }))}
                  className="input-field text-sm"
                />
              </div>

              {selectedTrader && (
                <div className="bg-[#0b0e1a]/80 p-2.5 rounded text-[11px] text-slate-400 space-y-1">
                  <div className="flex justify-between">
                    <span>{t('currentBalance')}</span>
                    <span>{selectedTrader.current_balance.toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-800/80 pt-1 font-semibold text-emerald-400">
                    <span>{t('balancePostPayment')}</span>
                    <span>
                      {(selectedTrader.current_balance - (Number(paymentData.amount) || 0)).toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition-colors"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow-lg hover:shadow-emerald-500/10 transition-colors"
                >
                  {submittingPayment ? (lang === 'ar' ? 'جاري المعالجة...' : 'Processing...') : t('submitPaymentBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
