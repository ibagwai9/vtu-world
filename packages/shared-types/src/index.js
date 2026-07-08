"use strict";
/**
 * @vtu/shared-types
 *
 * DTOs and types shared between frontend (web) and backend (api).
 * These are the contracts that both sides must agree on.
 * Any change here affects both frontend and backend — review carefully.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatNaira = formatNaira;
// ── Utility: format kobo to Naira string ─────────────────────────────────────
function formatNaira(amountKobo) {
    const naira = amountKobo / 100;
    return new Intl.NumberFormat('en-NG', {
        style: 'currency',
        currency: 'NGN',
        minimumFractionDigits: 2,
    }).format(naira);
}
//# sourceMappingURL=index.js.map