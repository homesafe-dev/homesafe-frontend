import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import adminSettingsApi from '../../api/adminSettingsApi';
import CodeBoxesInput from '../common/CodeBoxesInput';
import { getErrorMessage } from '../../utils/errorUtils';
import { formatNgnCurrency } from '../../utils/formatCurrency';

const inputClass =
  'w-full border border-gray-300 dark:border-gray-600 rounded p-2 focus:outline-none focus:ring-1 focus:ring-gray-400 disabled:opacity-50 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100';

const isMoney = (v: string) =>
  /^\d+(\.\d{1,2})?$/.test(v.trim()) && parseFloat(v) > 0;

// Changing limits needs a 2FA code (authenticator app or emailed code).
const WalletTransferLimitsCard: React.FC = () => {
  const [current, setCurrent] = useState<{
    max_per_transfer: number;
    max_per_day: number;
  } | null>(null);
  const [perTransfer, setPerTransfer] = useState('');
  const [perDay, setPerDay] = useState('');
  const [code, setCode] = useState('');
  const [codeHint, setCodeHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminSettingsApi.getTransferLimits();
      setCurrent(res.data);
      setPerTransfer(String(res.data.max_per_transfer));
      setPerDay(String(res.data.max_per_day));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const validate = (): boolean => {
    if (!isMoney(perTransfer) || !isMoney(perDay)) {
      setError('Enter valid amounts (max 2 decimal places).');
      return false;
    }
    if (parseFloat(perDay) < parseFloat(perTransfer)) {
      setError('Daily limit must be at least the per-transfer limit.');
      return false;
    }
    return true;
  };

  const requestCode = async () => {
    setError(null);
    setSuccess(null);
    if (!validate()) return;
    try {
      setBusy(true);
      const res = await adminSettingsApi.requestTransferLimitsCode();
      setCodeHint(
        res.data?.method === 'authenticator'
          ? 'Enter the 6-digit code from your authenticator app.'
          : 'We sent a 6-digit code to your email. It expires in 10 minutes.'
      );
      setCode('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setError(null);
    if (!validate()) return;
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code.');
      return;
    }
    try {
      setBusy(true);
      const res = await adminSettingsApi.updateTransferLimits(
        parseFloat(perTransfer),
        parseFloat(perDay),
        code
      );
      setCurrent(res.data);
      setCodeHint(null);
      setCode('');
      setSuccess('Transfer limits updated.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    setCodeHint(null);
    setCode('');
    setError(null);
    if (current) {
      setPerTransfer(String(current.max_per_transfer));
      setPerDay(String(current.max_per_day));
    }
  };

  return (
    <div className="bg-surface rounded-lg shadow-sm border border-border-default dark:border-gray-700 p-4 sm:p-6 mb-6">
      <div className="flex items-center gap-2 mb-1">
        <ShieldCheck className="w-5 h-5 text-[#174B35] dark:text-green-400" />
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Wallet transfer limits
        </h2>
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
        Limits for user-to-user wallet transfers. Changes need a 2FA code.
        {current && (
          <>
            {' '}
            Current: {formatNgnCurrency(current.max_per_transfer)} per transfer,{' '}
            {formatNgnCurrency(current.max_per_day)} per day.
          </>
        )}
      </p>

      {error && (
        <div
          role="alert"
          className="mb-4 p-3 bg-red-100 text-red-700 rounded-md text-sm"
        >
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3 bg-green-100 text-green-700 rounded-md text-sm">
          {success}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label
                htmlFor="limit-per-transfer"
                className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Max per transfer (₦)
              </label>
              <input
                id="limit-per-transfer"
                inputMode="decimal"
                className={inputClass}
                value={perTransfer}
                onChange={(e) =>
                  setPerTransfer(e.target.value.replace(/[^\d.]/g, ''))
                }
                disabled={busy || !!codeHint}
              />
            </div>
            <div>
              <label
                htmlFor="limit-per-day"
                className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Max per day (₦)
              </label>
              <input
                id="limit-per-day"
                inputMode="decimal"
                className={inputClass}
                value={perDay}
                onChange={(e) =>
                  setPerDay(e.target.value.replace(/[^\d.]/g, ''))
                }
                disabled={busy || !!codeHint}
              />
            </div>
          </div>

          {codeHint ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {codeHint}
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="w-full sm:w-auto">
                  <CodeBoxesInput
                    value={code}
                    onChange={setCode}
                    autoFocus
                    ariaLabel="2FA code"
                    disabled={busy}
                  />
                </div>
                <button
                  type="button"
                  onClick={save}
                  disabled={busy}
                  className="px-4 py-2 bg-[#174B35] hover:bg-[#246D51] text-white rounded-md text-sm font-medium disabled:opacity-50"
                >
                  {busy ? 'Saving…' : 'Confirm change'}
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  disabled={busy}
                  className="px-4 py-2 border border-gray-300 text-gray-700 dark:text-gray-300 rounded-md text-sm font-medium disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={requestCode}
              disabled={busy}
              className="px-4 py-2 bg-[#A5EA91] hover:bg-[#95ddb1] text-[#174B35] rounded-md text-sm font-medium disabled:opacity-50"
            >
              {busy ? 'Please wait…' : 'Change limits'}
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default WalletTransferLimitsCard;
