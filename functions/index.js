const { onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

/**
 * OPTION A: Firestore Database Trigger
 * Automatically fires when a loading document status transitions to "Delivered".
 * Performs updates inside a transaction for atomic safety.
 */
exports.onLoadingDeliveredTrigger = onDocumentUpdated("Daily_Loadings/{loadingId}", async (event) => {
  const beforeData = event.data.before.data();
  const afterData = event.data.after.data();

  // Trigger only if status transitions to "Delivered"
  if (beforeData.status !== "Delivered" && afterData.status === "Delivered") {
    const loadingId = event.params.loadingId;
    const quotaId = afterData.quota_id;
    const traderId = afterData.trader_id;
    const qty = Number(afterData.qty_tons);
    const price = Number(afterData.selling_price_ton);
    const transactionValue = qty * price;
    const now = new Date().toISOString();

    const quotaRef = db.collection("Factory_Quotas").doc(quotaId);
    const traderRef = db.collection("Traders").doc(traderId);
    const txRef = db.collection("Trader_Transactions").doc();

    try {
      await db.runTransaction(async (transaction) => {
        // 1. Get Quota and Trader records
        const quotaDoc = await transaction.get(quotaRef);
        if (!quotaDoc.exists) throw new Error(`Quota ${quotaId} does not exist.`);
        
        const traderDoc = await transaction.get(traderRef);
        if (!traderDoc.exists) throw new Error(`Trader ${traderId} does not exist.`);

        const quotaData = quotaDoc.data();
        const traderData = traderDoc.data();

        // 2. Compute new values
        const newExecuted = Number(quotaData.executed_tons || 0) + qty;
        const newRemaining = Number(quotaData.total_allocated) - newExecuted;
        const newBalance = Number(traderData.current_balance || 0) + transactionValue;

        // 3. Commit operations
        transaction.update(quotaRef, {
          executed_tons: newExecuted,
          remaining_tons: newRemaining
        });
        transaction.update(traderRef, {
          current_balance: newBalance
        });
        transaction.set(txRef, {
          transaction_id: txRef.id,
          trader_id: traderId,
          date: now,
          type: "Inflow",
          amount: transactionValue,
          reference_id: loadingId
        });
      });
      console.log(`Successfully completed billing trigger for Loading ID: ${loadingId}`);
    } catch (err) {
      console.error(`Transaction failed for Loading ID ${loadingId}:`, err);
      // In production, write this to an error log collection or alert system
    }
  }
});

/**
 * OPTION B: HTTPS Callable Function
 * Direct API endpoint to confirm a delivery from the dispatcher interface.
 * Ensures the transaction executes securely on the backend.
 */
exports.confirmDeliveryCallable = onCall(async (request) => {
  const { loadingId } = request.data;
  
  if (!loadingId) {
    throw new HttpsError("invalid-argument", "The function must be called with a loadingId.");
  }

  // Restrict to authorized users
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated.");
  }

  const loadingRef = db.collection("Daily_Loadings").doc(loadingId);
  const now = new Date().toISOString();

  try {
    await db.runTransaction(async (transaction) => {
      // 1. Get loading details
      const loadingDoc = await transaction.get(loadingRef);
      if (!loadingDoc.exists) {
        throw new HttpsError("not-found", `Loading shipment ${loadingId} not found.`);
      }

      const loading = loadingDoc.data();
      if (loading.status === "Delivered") {
        throw new HttpsError("failed-precondition", "Shipment is already delivered.");
      }

      // 2. Retrieve quota and trader details
      const quotaRef = db.collection("Factory_Quotas").doc(loading.quota_id);
      const traderRef = db.collection("Traders").doc(loading.trader_id);
      const txRef = db.collection("Trader_Transactions").doc();

      const [quotaDoc, traderDoc] = await Promise.all([
        transaction.get(quotaRef),
        transaction.get(traderRef)
      ]);

      if (!quotaDoc.exists) {
        throw new HttpsError("not-found", `Quota ${loading.quota_id} not found.`);
      }
      if (!traderDoc.exists) {
        throw new HttpsError("not-found", `Trader ${loading.trader_id} not found.`);
      }

      const quota = quotaDoc.data();
      const trader = traderDoc.data();

      // 3. Calculate financial values
      const qty = Number(loading.qty_tons);
      const price = Number(loading.selling_price_ton);
      const val = qty * price;

      const newExecuted = Number(quota.executed_tons || 0) + qty;
      const newRemaining = Number(quota.total_allocated) - newExecuted;
      const newBalance = Number(trader.current_balance || 0) + val;

      // 4. Write all updates
      transaction.update(loadingRef, { status: "Delivered" });
      transaction.update(quotaRef, {
        executed_tons: newExecuted,
        remaining_tons: newRemaining
      });
      transaction.update(traderRef, {
        current_balance: newBalance
      });
      transaction.set(txRef, {
        transaction_id: txRef.id,
        trader_id: loading.trader_id,
        date: now,
        type: "Inflow",
        amount: val,
        reference_id: loadingId
      });
    });

    return { success: true, message: "Delivery confirmed and ledger updated." };
  } catch (error) {
    console.error("Error in confirmDeliveryCallable:", error);
    throw new HttpsError("internal", error.message || "Failed to confirm delivery.");
  }
});
