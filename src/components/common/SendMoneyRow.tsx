import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Plus } from 'lucide-react';
import walletApi from '../../api/walletApi';
import kycApi from '../../api/kycApi';
import { TransferRecipientPick } from './WalletTransferModal';
import Avatar from './Avatar';

interface Person {
  id: number;
  name: string;
  handle: string;
  avatar: string | null;
  kind: 'recent' | 'staff';
}

interface SendMoneyRowProps {
  /** Opens the transfer modal; a person pre-fills the recipient */
  onSend: (pick: TransferRecipientPick | null) => void;
  /** KYC page for this role */
  kycPath: string;
  /** Bump after a transfer so recents refresh */
  refreshKey?: number;
}

const shortName = (name: string) => {
  const [first, last] = name.split(/\s+/);
  return last ? `${first} ${last[0]}.` : first;
};

// "Send money" row under the wallet card: New, then recent recipients and (employers) staff
const SendMoneyRow: React.FC<SendMoneyRowProps> = ({
  onSend,
  kycPath,
  refreshKey = 0,
}) => {
  const [people, setPeople] = useState<Person[]>([]);
  const [canSend, setCanSend] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    walletApi
      .getTransferRecipients()
      .then(
        (res) => alive && setPeople(Array.isArray(res.data) ? res.data : [])
      )
      .catch(() => alive && setPeople([]));
    kycApi
      .getHub()
      .then((res) => alive && setCanSend(!!res.data?.can?.wallet_topup))
      // The API still enforces KYC; don't hide sending if the status call fails
      .catch(() => alive && setCanSend(true));
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  if (canSend === false) {
    return (
      <section aria-label="Send money" className="mb-6">
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-3">
          Send money
        </h2>
        <div className="bg-surface border border-border-default rounded-lg p-4 flex gap-3 items-start">
          <span className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
            <Lock className="w-5 h-5 text-amber-800" aria-hidden="true" />
          </span>
          <div className="flex-1">
            <p className="font-semibold text-gray-900 dark:text-gray-100">
              Add a bank account to send money
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Verify a bank account in your name (KYC Tier 2). It takes about 2
              minutes.
            </p>
            <Link
              to={kycPath}
              className="inline-flex items-center px-4 py-2 rounded-md bg-[#174B35] hover:bg-[#246D51] text-white text-sm font-medium"
            >
              Add bank account →
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Send money" className="mb-6">
      <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-3">
        Send money
      </h2>
      <div className="flex items-start gap-4 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onSend(null)}
          className="flex flex-col items-center gap-1.5 w-16 flex-shrink-0"
          aria-label="New transfer"
        >
          <span className="w-14 h-14 rounded-full bg-[#174B35] hover:bg-[#246D51] text-[#97F47D] flex items-center justify-center">
            <Plus className="w-6 h-6" aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold text-gray-900 dark:text-gray-100">
            New
          </span>
        </button>

        {people.length === 0 ? (
          <p className="self-center text-sm text-gray-600 dark:text-gray-400">
            Send money to anyone on HomeSafe by <strong>username</strong> or
            email.
          </p>
        ) : (
          people.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSend({ handle: p.handle, name: p.name })}
              className="flex flex-col items-center gap-1.5 w-16 flex-shrink-0"
              aria-label={`Send money to ${p.name}`}
              title={p.kind === 'staff' ? 'Your staff' : 'Recently paid'}
            >
              <Avatar
                src={p.avatar}
                firstName={p.name.split(/\s+/)[0] ?? ''}
                lastName={p.name.split(/\s+/).slice(1).join(' ')}
                size="md"
                className="w-14 h-14 text-base bg-gray-100"
              />
              <span className="text-xs text-gray-700 dark:text-gray-300 truncate w-full text-center">
                {shortName(p.name)}
              </span>
            </button>
          ))
        )}
      </div>
    </section>
  );
};

export default SendMoneyRow;
