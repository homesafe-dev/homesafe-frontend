import React, { useState } from 'react';
import { FiX } from 'react-icons/fi';
import walletApi from '../../api/walletApi';
import CodeBoxesInput from './CodeBoxesInput';
import { getErrorMessage } from '../../utils/errorUtils';
import { formatNgnCurrency } from '../../utils/formatCurrency';

interface WalletTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type Step = 'details' | 'code';

const inputClass =
  'w-full border border-gray-300 rounded p-2 sm:p-3 focus:outline-none focus:ring-1 focus:ring-gray-400 disabled:opacity-50 text-sm sm:text-base bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100';

// Two steps: recipient + amount → code (email or authenticator) → send.
const WalletTransferModal: React.FC<WalletTransferModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState<Step>('details');
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [code, setCode] = useState('');
  const [codeHint, setCodeHint] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const amountValue = parseFloat(amount);

  const reset = () => {
    setStep('details');
    setRecipient('');
    setAmount('');
    setCode('');
    setCodeHint('');
    setError(null);
    setSuccess(null);
  };

  const handleClose = () => {
    if (isLoading) return;
    reset();
    onClose();
  };

  const requestCode = async () => {
    setError(null);
    if (!recipient.trim()) {
      setError('Enter the recipient email or username.');
      return;
    }
    if (!amount || Number.isNaN(amountValue) || amountValue <= 0) {
      setError('Enter a valid amount.');
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) {
      setError('Amount can have at most 2 decimal places.');
      return;
    }

    try {
      setIsLoading(true);
      const res = await walletApi.requestTransferCode(
        recipient.trim(),
        amountValue
      );
      setCodeHint(
        res.data?.method === 'authenticator'
          ? 'Enter the 6-digit code from your authenticator app.'
          : 'We sent a 6-digit code to your email. It expires in 10 minutes.'
      );
      setCode('');
      setStep('code');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const sendMoney = async () => {
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code.');
      return;
    }

    try {
      setIsLoading(true);
      const res = await walletApi.transfer(recipient.trim(), amountValue, code);
      if (res?.status) {
        setSuccess(`${formatNgnCurrency(amountValue)} sent successfully.`);
        onSuccess?.();
        setTimeout(() => {
          reset();
          onClose();
        }, 1500);
      } else {
        setError(res?.message || 'Transfer failed.');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={handleClose}
      ></div>
      <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-md relative z-10 max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl sm:text-2xl font-medium text-gray-800 dark:text-gray-200">
              Send Money
            </h2>
            <button
              onClick={handleClose}
              className="rounded-full p-1 hover:bg-gray-100 dark:hover:bg-gray-700"
              disabled={isLoading}
              aria-label="Close"
            >
              <FiX size={18} />
            </button>
          </div>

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

          {step === 'details' ? (
            <>
              <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm sm:text-base">
                Send money from your wallet to another HomeSafe user.
              </p>
              <div className="mb-3 sm:mb-4">
                <label
                  htmlFor="transfer-recipient"
                  className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  Recipient email or username
                </label>
                <input
                  id="transfer-recipient"
                  type="text"
                  autoComplete="off"
                  placeholder="name@example.com"
                  className={inputClass}
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <div className="mb-4 sm:mb-6">
                <label
                  htmlFor="transfer-amount"
                  className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  Amount (₦)
                </label>
                <input
                  id="transfer-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="5000"
                  className={inputClass}
                  value={amount}
                  onChange={(e) =>
                    setAmount(e.target.value.replace(/[^\d.]/g, ''))
                  }
                  disabled={isLoading}
                />
              </div>
              <button
                type="button"
                onClick={requestCode}
                disabled={isLoading}
                className="w-full bg-[#174B35] hover:bg-[#246D51] text-white py-2.5 rounded-md text-sm font-medium disabled:opacity-50"
              >
                {isLoading ? 'Please wait…' : 'Continue'}
              </button>
            </>
          ) : (
            <>
              <p className="text-gray-600 dark:text-gray-400 mb-2 text-sm sm:text-base">
                Sending <strong>{formatNgnCurrency(amountValue)}</strong> to{' '}
                <strong>{recipient.trim()}</strong>.
              </p>
              <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm">
                {codeHint}
              </p>
              <div className="mb-4 sm:mb-6">
                <CodeBoxesInput
                  value={code}
                  onChange={setCode}
                  autoFocus
                  ariaLabel="Transfer code"
                  disabled={isLoading || !!success}
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    setError(null);
                  }}
                  disabled={isLoading || !!success}
                  className="flex-1 border border-gray-300 text-gray-700 dark:text-gray-300 py-2.5 rounded-md text-sm font-medium disabled:opacity-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={sendMoney}
                  disabled={isLoading || !!success}
                  className="flex-1 bg-[#174B35] hover:bg-[#246D51] text-white py-2.5 rounded-md text-sm font-medium disabled:opacity-50"
                >
                  {isLoading ? 'Sending…' : 'Send'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default WalletTransferModal;
