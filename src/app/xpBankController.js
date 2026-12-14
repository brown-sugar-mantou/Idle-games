/**
 * xpBankController.js
 * V398 S6 經驗蓄能壓級鎖控制器：上鎖／解鎖、狀態檢視與爆發到期檢查。
 */

import { isFeatureOn } from '../config/featureFlags.js?v=399';
import { getExpToNext } from '../logic/statCalc.js?v=399';
import { bankRelease, bankFill, XP_BANK } from '../logic/sysStory2.js?v=399';

export function toggleXpBank(state, callbacks = {}) {
  const iso = state?.isekai;
  if (!iso || !isFeatureOn('isekai') || iso.system?.id !== 'xp_bank') return;
  const xb = iso.xpbank;
  if (!xb.on) {
    xb.on = true;
    callbacks.addLog?.('🔒 壓級鎖啟動：之後獲得的經驗存進反應爐（暫停升級）。想爆發時再點一次解鎖。', 'system');
  } else {
    const need = getExpToNext(state.level || 1);
    const r = bankRelease(xb, need, iso.system.tier || 0);
    if (r) {
      if (r.exp > 0) callbacks.grantExp?.(r.exp, { raw: true, skipGap: true, skipTrack: true });
      callbacks.addLog?.(
        r.pct > 0
          ? `💥 壓級釋放！經驗 +${r.exp}，全屬性 +${r.pct}%（${Math.round(XP_BANK.burstMs / 60000)} 分鐘）`
          : '🔓 壓級鎖解除（沒有存到經驗，無爆發）',
        'victory',
      );
      if (r.exp > 0) callbacks.onXpRelease?.(Math.max(1, Math.ceil((state.stage || 1) / 10)));
    }
  }
  callbacks.refreshStatsAndUI?.();
  callbacks.persistAll?.(true);
  callbacks.refreshPill?.();
}

export function xpBankView(state, now = Date.now()) {
  const iso = state?.isekai;
  if (!iso || !isFeatureOn('isekai') || iso.system?.id !== 'xp_bank') return null;
  const xb = iso.xpbank;
  return {
    on: xb.on,
    fill: bankFill(xb, getExpToNext(state.level || 1)),
    bank: xb.bank,
    pct: xb.pct > 0 && xb.until > now ? xb.pct : 0,
    remainMs: Math.max(0, xb.until - now),
    tier: iso.system.tier || 0,
  };
}

export function tickXpBank(state, callbacks = {}, now = Date.now()) {
  const xb = state?.isekai?.xpbank;
  if (!xb || !(xb.pct > 0) || xb.until > now) return;
  xb.pct = 0;
  xb.until = 0;
  callbacks.refreshStatsAndUI?.();
  callbacks.addLog?.('⌛ 壓級爆發結束', 'system');
}

export function createXpBankController({ getState, addLog, grantExp, onXpRelease, refreshStatsAndUI, persistAll, refreshPill }) {
  const callbacks = { addLog, grantExp, onXpRelease, refreshStatsAndUI, persistAll, refreshPill };
  return {
    toggleXpBank: () => toggleXpBank(getState(), callbacks),
    xpBankView: () => xpBankView(getState()),
    tickXpBank: () => tickXpBank(getState(), callbacks),
  };
}
