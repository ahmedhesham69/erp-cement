import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  setDoc, 
  addDoc, 
  updateDoc, 
  runTransaction,
  query,
  where,
  orderBy,
  Timestamp
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "../firebase";

// Active Mode State: 'firebase' or 'mock'
let activeMode = isFirebaseConfigured ? 'firebase' : 'mock';

export const getDbMode = () => activeMode;
export const setDbMode = (mode) => {
  if (mode === 'firebase' && !isFirebaseConfigured) {
    throw new Error("Firebase is not configured. Cannot switch to live mode.");
  }
  activeMode = mode;
  localStorage.setItem("cementflow_db_mode", mode);
  window.dispatchEvent(new Event("db-mode-changed"));
};

// Auto-restore saved mode if possible
const savedMode = localStorage.getItem("cementflow_db_mode");
if (savedMode && (savedMode === 'firebase' || savedMode === 'mock')) {
  if (savedMode === 'firebase' && isFirebaseConfigured) {
    activeMode = 'firebase';
  } else {
    activeMode = 'mock';
  }
}

// ==========================================
// SEED DATA FOR MOCK LOGIC & INITIAL VALUES
// ==========================================
const DEFAULT_QUOTAS = [
  {
    quota_id: "quota_suez_42.5",
    grade: "42.5N",
    packaging: "50kg Bags",
    source_location: "Suez Cement Factory (Factory A)",
    total_allocated: 5000,
    executed_tons: 1200,
    remaining_tons: 3800,
    cost_price_ton: 80
  },
  {
    quota_id: "quota_suez_52.5",
    grade: "52.5R",
    packaging: "Bulk",
    source_location: "Suez Cement Factory (Factory A)",
    total_allocated: 3000,
    executed_tons: 800,
    remaining_tons: 2200,
    cost_price_ton: 95
  },
  {
    quota_id: "quota_helwan_42.5",
    grade: "42.5N",
    packaging: "Bulk",
    source_location: "Helwan Cement (Factory B)",
    total_allocated: 4000,
    executed_tons: 3000,
    remaining_tons: 1000,
    cost_price_ton: 78
  },
  {
    quota_id: "quota_alex_32.5",
    grade: "32.5N",
    packaging: "50kg Bags",
    source_location: "Alexandria Cement (Factory C)",
    total_allocated: 2000,
    executed_tons: 1900,
    remaining_tons: 100,
    cost_price_ton: 72
  }
];

const DEFAULT_TRADERS = [
  {
    trader_id: "trader_jihad",
    trader_name: "Al-Jihad Trading Corp",
    region: "Cairo",
    current_balance: 45000 // Credit debt
  },
  {
    trader_id: "trader_delta",
    trader_name: "Delta Cement Distributors",
    region: "Alexandria",
    current_balance: 12000
  },
  {
    trader_id: "trader_horizon",
    trader_name: "Horizon Logistics Ltd",
    region: "Giza",
    current_balance: 0
  }
];

const DEFAULT_LOADINGS = [
  {
    loading_id: "loading_001",
    quota_id: "quota_suez_42.5",
    date: "2026-06-21",
    driver_name: "Mahmoud Hassan",
    transport_office: "Speedy Transport Co.",
    qty_tons: 25,
    destination: "New Cairo Site A",
    trader_id: "trader_jihad",
    selling_price_ton: 85,
    status: "Delivered"
  },
  {
    loading_id: "loading_002",
    quota_id: "quota_helwan_42.5",
    date: "2026-06-22",
    driver_name: "Ahmed Ali",
    transport_office: "El-Eman Trucking",
    qty_tons: 30,
    destination: "Giza Warehouse 3",
    trader_id: "trader_horizon",
    selling_price_ton: 82,
    status: "In_Transit"
  },
  {
    loading_id: "loading_003",
    quota_id: "quota_alex_32.5",
    date: "2026-06-23",
    driver_name: "Sayed Ibrahim",
    transport_office: "Alex Cargo",
    qty_tons: 15,
    destination: "Amreya Stores",
    trader_id: "trader_delta",
    selling_price_ton: 76,
    status: "Draft"
  }
];

const DEFAULT_TRANSACTIONS = [
  {
    transaction_id: "tx_001",
    trader_id: "trader_jihad",
    date: "2026-06-21T10:30:00Z",
    type: "Inflow",
    amount: 2125, // 25 tons * 85
    reference_id: "loading_001"
  },
  {
    transaction_id: "tx_002",
    trader_id: "trader_jihad",
    date: "2026-06-20T14:00:00Z",
    type: "Payment",
    amount: 5000,
    reference_id: "REC-99812"
  }
];

// Initialize Mock Local Storage if not set
const initMockStorage = (force = false) => {
  if (force || !localStorage.getItem("mock_quotas")) {
    localStorage.setItem("mock_quotas", JSON.stringify(DEFAULT_QUOTAS));
    localStorage.setItem("mock_traders", JSON.stringify(DEFAULT_TRADERS));
    localStorage.setItem("mock_loadings", JSON.stringify(DEFAULT_LOADINGS));
    localStorage.setItem("mock_transactions", JSON.stringify(DEFAULT_TRANSACTIONS));
    console.log("Mock data initialized in LocalStorage.");
  }
};
initMockStorage();

export const resetMockDatabase = () => {
  initMockStorage(true);
};

// Helpers for Mock Storage reads/writes
const getMockData = (key) => JSON.parse(localStorage.getItem(key) || "[]");
const setMockData = (key, data) => localStorage.setItem(key, JSON.stringify(data));

// ==========================================
// DB SERVICE METHODS (Dual Engine Routing)
// ==========================================

// 1. FACTORY QUOTAS
export const getQuotas = async () => {
  if (activeMode === 'firebase') {
    const querySnapshot = await getDocs(collection(db, "Factory_Quotas"));
    return querySnapshot.docs.map(doc => ({ quota_id: doc.id, ...doc.data() }));
  } else {
    return getMockData("mock_quotas");
  }
};

export const createQuota = async (quota) => {
  const quota_id = quota.quota_id || `quota_${Date.now()}`;
  const data = {
    ...quota,
    quota_id,
    executed_tons: Number(quota.executed_tons || 0),
    total_allocated: Number(quota.total_allocated),
    remaining_tons: Number(quota.total_allocated) - Number(quota.executed_tons || 0),
    cost_price_ton: Number(quota.cost_price_ton)
  };

  if (activeMode === 'firebase') {
    await setDoc(doc(db, "Factory_Quotas", quota_id), data);
    return data;
  } else {
    const list = getMockData("mock_quotas");
    list.push(data);
    setMockData("mock_quotas", list);
    return data;
  }
};

// 2. TRADERS
export const getTraders = async () => {
  if (activeMode === 'firebase') {
    const querySnapshot = await getDocs(collection(db, "Traders"));
    return querySnapshot.docs.map(doc => ({ trader_id: doc.id, ...doc.data() }));
  } else {
    return getMockData("mock_traders");
  }
};

export const createTrader = async (trader) => {
  const trader_id = trader.trader_id || `trader_${Date.now()}`;
  const data = {
    ...trader,
    trader_id,
    current_balance: Number(trader.current_balance || 0)
  };

  if (activeMode === 'firebase') {
    await setDoc(doc(db, "Traders", trader_id), data);
    return data;
  } else {
    const list = getMockData("mock_traders");
    list.push(data);
    setMockData("mock_traders", list);
    return data;
  }
};

// 3. DAILY LOADINGS
export const getLoadings = async () => {
  if (activeMode === 'firebase') {
    const querySnapshot = await getDocs(collection(db, "Daily_Loadings"));
    return querySnapshot.docs.map(doc => ({ loading_id: doc.id, ...doc.data() }));
  } else {
    return getMockData("mock_loadings");
  }
};

export const createLoading = async (loading) => {
  const loading_id = loading.loading_id || `loading_${Date.now()}`;
  const data = {
    ...loading,
    loading_id,
    qty_tons: Number(loading.qty_tons),
    selling_price_ton: Number(loading.selling_price_ton),
    status: loading.status || "Draft"
  };

  if (activeMode === 'firebase') {
    await setDoc(doc(db, "Daily_Loadings", loading_id), data);
    return data;
  } else {
    const list = getMockData("mock_loadings");
    list.push(data);
    setMockData("mock_loadings", list);
    return data;
  }
};

// Seamless loading updates during Draft or In_Transit status (Redirection Logic)
export const updateLoadingRedirection = async (loadingId, traderId, destination, sellingPriceTon) => {
  if (activeMode === 'firebase') {
    const loadingRef = doc(db, "Daily_Loadings", loadingId);
    
    // Run inside transaction to verify status remains non-delivered
    await runTransaction(db, async (transaction) => {
      const loadingDoc = await transaction.get(loadingRef);
      if (!loadingDoc.exists()) throw new Error("Loading shipment does not exist.");
      
      const loading = loadingDoc.data();
      if (loading.status === "Delivered") {
        throw new Error("Cannot redirect loading. Shipment has already been delivered and billed.");
      }

      transaction.update(loadingRef, {
        trader_id: traderId,
        destination: destination,
        selling_price_ton: Number(sellingPriceTon)
      });
    });
  } else {
    const list = getMockData("mock_loadings");
    const idx = list.findIndex(l => l.loading_id === loadingId);
    if (idx === -1) throw new Error("Loading shipment does not exist.");
    if (list[idx].status === "Delivered") {
      throw new Error("Cannot redirect loading. Shipment has already been delivered.");
    }
    list[idx].trader_id = traderId;
    list[idx].destination = destination;
    list[idx].selling_price_ton = Number(sellingPriceTon);
    setMockData("mock_loadings", list);
  }
};

// General loading updates (e.g. status flow: Draft -> In_Transit)
export const updateLoadingStatus = async (loadingId, status) => {
  if (status === "Delivered") {
    // Delivery confirmation must run through the atomic confirmation transaction!
    return confirmLoadingDelivery(loadingId);
  }

  if (activeMode === 'firebase') {
    const loadingRef = doc(db, "Daily_Loadings", loadingId);
    await updateDoc(loadingRef, { status });
  } else {
    const list = getMockData("mock_loadings");
    const idx = list.findIndex(l => l.loading_id === loadingId);
    if (idx === -1) throw new Error("Loading shipment does not exist.");
    list[idx].status = status;
    setMockData("mock_loadings", list);
  }
};

// 4. TRADER TRANSACTIONS AND LEDGER
export const getTraderTransactions = async (traderId) => {
  if (activeMode === 'firebase') {
    const q = query(
      collection(db, "Trader_Transactions"),
      where("trader_id", "==", traderId)
    );
    const querySnapshot = await getDocs(q);
    const results = querySnapshot.docs.map(doc => ({ transaction_id: doc.id, ...doc.data() }));
    // Sort client-side if server index is not yet built, for clean reliability
    return results.sort((a, b) => new Date(b.date) - new Date(a.date));
  } else {
    const list = getMockData("mock_transactions");
    return list
      .filter(tx => tx.trader_id === traderId)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }
};

// ==========================================
// CORE LOGIC ATOMIC TRANSACTIONS
// ==========================================

/**
 * Confirm Delivery Atomic Transaction
 * Updates:
 *   1. Loading Status -> 'Delivered'
 *   2. Quota Executed -> +qty_tons, Quota Remaining -> Recalculated
 *   3. Trader Current Balance -> + (qty_tons * selling_price_ton)
 *   4. Logs Inflow in Trader_Transactions
 */
export const confirmLoadingDelivery = async (loadingId) => {
  const now = new Date().toISOString();

  if (activeMode === 'firebase') {
    const loadingRef = doc(db, "Daily_Loadings", loadingId);
    
    await runTransaction(db, async (transaction) => {
      // 1. Fetch Loading
      const loadingDoc = await transaction.get(loadingRef);
      if (!loadingDoc.exists()) throw new Error("Loading shipment not found.");
      
      const loadingData = loadingDoc.data();
      if (loadingData.status === "Delivered") {
        throw new Error("Shipment is already delivered.");
      }

      // 2. Fetch Quota
      const quotaRef = doc(db, "Factory_Quotas", loadingData.quota_id);
      const quotaDoc = await transaction.get(quotaRef);
      if (!quotaDoc.exists()) throw new Error("Quota associated with this shipment not found.");
      
      const quotaData = quotaDoc.data();

      // 3. Fetch Trader
      const traderRef = doc(db, "Traders", loadingData.trader_id);
      const traderDoc = await transaction.get(traderRef);
      if (!traderDoc.exists()) throw new Error("Trader associated with this shipment not found.");
      
      const traderData = traderDoc.data();

      // 4. Calculate Values
      const qty = Number(loadingData.qty_tons);
      const price = Number(loadingData.selling_price_ton);
      const transactionValue = qty * price;

      const newExecutedTons = Number(quotaData.executed_tons || 0) + qty;
      const newRemainingTons = Number(quotaData.total_allocated) - newExecutedTons;
      const newTraderBalance = Number(traderData.current_balance || 0) + transactionValue;

      // 5. Generate Transaction Doc Reference
      const txRef = doc(collection(db, "Trader_Transactions"));

      // 6. Perform Updates
      transaction.update(loadingRef, { status: "Delivered" });
      transaction.update(quotaRef, {
        executed_tons: newExecutedTons,
        remaining_tons: newRemainingTons
      });
      transaction.update(traderRef, {
        current_balance: newTraderBalance
      });
      transaction.set(txRef, {
        transaction_id: txRef.id,
        trader_id: loadingData.trader_id,
        date: now,
        type: "Inflow",
        amount: transactionValue,
        reference_id: loadingId
      });
    });

  } else {
    // --- LOCAL STORAGE MOCK TRANSACTION EMULATOR ---
    const loadings = getMockData("mock_loadings");
    const quotas = getMockData("mock_quotas");
    const traders = getMockData("mock_traders");
    const transactions = getMockData("mock_transactions");

    // 1. Fetch & Verify Loading
    const loadingIdx = loadings.findIndex(l => l.loading_id === loadingId);
    if (loadingIdx === -1) throw new Error("Loading shipment not found.");
    const loading = loadings[loadingIdx];
    if (loading.status === "Delivered") throw new Error("Shipment is already delivered.");

    // 2. Fetch Quota
    const quotaIdx = quotas.findIndex(q => q.quota_id === loading.quota_id);
    if (quotaIdx === -1) throw new Error("Quota associated with this shipment not found.");
    const quota = quotas[quotaIdx];

    // 3. Fetch Trader
    const traderIdx = traders.findIndex(t => t.trader_id === loading.trader_id);
    if (traderIdx === -1) throw new Error("Trader associated with this shipment not found.");
    const trader = traders[traderIdx];

    // 4. Calculate Values
    const qty = Number(loading.qty_tons);
    const price = Number(loading.selling_price_ton);
    const transactionValue = qty * price;

    quota.executed_tons = Number(quota.executed_tons || 0) + qty;
    quota.remaining_tons = Number(quota.total_allocated) - quota.executed_tons;
    trader.current_balance = Number(trader.current_balance || 0) + transactionValue;
    loading.status = "Delivered";

    const newTx = {
      transaction_id: `tx_${Date.now()}`,
      trader_id: loading.trader_id,
      date: now,
      type: "Inflow",
      amount: transactionValue,
      reference_id: loadingId
    };

    // 5. Commit Mock Transaction
    transactions.push(newTx);
    setMockData("mock_loadings", loadings);
    setMockData("mock_quotas", quotas);
    setMockData("mock_traders", traders);
    setMockData("mock_transactions", transactions);
  }
};

/**
 * Record Payment Atomic Transaction
 * Updates:
 *   1. Trader Current Balance -> - amount
 *   2. Logs Payment in Trader_Transactions
 */
export const recordPayment = async (traderId, amount, referenceId) => {
  const paymentAmount = Number(amount);
  if (isNaN(paymentAmount) || paymentAmount <= 0) {
    throw new Error("Amount must be a positive number.");
  }
  
  const now = new Date().toISOString();

  if (activeMode === 'firebase') {
    const traderRef = doc(db, "Traders", traderId);

    await runTransaction(db, async (transaction) => {
      const traderDoc = await transaction.get(traderRef);
      if (!traderDoc.exists()) throw new Error("Trader not found.");

      const traderData = traderDoc.data();
      const newBalance = Number(traderData.current_balance || 0) - paymentAmount;

      const txRef = doc(collection(db, "Trader_Transactions"));

      transaction.update(traderRef, { current_balance: newBalance });
      transaction.set(txRef, {
        transaction_id: txRef.id,
        trader_id: traderId,
        date: now,
        type: "Payment",
        amount: paymentAmount,
        reference_id: referenceId || `PMT-${Date.now().toString().slice(-6)}`
      });
    });
  } else {
    // --- LOCAL STORAGE MOCK TRANSACTION EMULATOR ---
    const traders = getMockData("mock_traders");
    const transactions = getMockData("mock_transactions");

    const traderIdx = traders.findIndex(t => t.trader_id === traderId);
    if (traderIdx === -1) throw new Error("Trader not found.");

    const trader = traders[traderIdx];
    trader.current_balance = Number(trader.current_balance || 0) - paymentAmount;

    const newTx = {
      transaction_id: `tx_${Date.now()}`,
      trader_id: traderId,
      date: now,
      type: "Payment",
      amount: paymentAmount,
      reference_id: referenceId || `PMT-${Date.now().toString().slice(-6)}`
    };

    transactions.push(newTx);
    setMockData("mock_traders", traders);
    setMockData("mock_transactions", transactions);
  }
};

/**
 * Seeding helper function to prefill Firebase with mock collections
 * Use this to easily initialize the Firestore environment
 */
export const seedFirebaseCollections = async () => {
  if (activeMode !== 'firebase') return;
  
  try {
    // Seed Quotas
    for (const q of DEFAULT_QUOTAS) {
      await setDoc(doc(db, "Factory_Quotas", q.quota_id), q);
    }
    // Seed Traders
    for (const t of DEFAULT_TRADERS) {
      await setDoc(doc(db, "Traders", t.trader_id), t);
    }
    // Seed Loadings
    for (const l of DEFAULT_LOADINGS) {
      await setDoc(doc(db, "Daily_Loadings", l.loading_id), l);
    }
    // Seed Transactions
    for (const tx of DEFAULT_TRANSACTIONS) {
      await setDoc(doc(db, "Trader_Transactions", tx.transaction_id), tx);
    }
    console.log("Firebase Firestore collections seeded successfully.");
  } catch (error) {
    console.error("Failed to seed Firebase:", error);
    throw error;
  }
};
