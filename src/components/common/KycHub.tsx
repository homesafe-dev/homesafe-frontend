import React, { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import {
  ArrowLeft,
  Camera,
  CheckCircle,
  CreditCard,
  FileText,
  IdCard,
  Landmark,
  Lock,
  Shield,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import kycApi, { Bank, KycHub as KycHubData } from '../../api/kycApi';
import { getErrorMessage } from '../../utils/errorUtils';

interface KycHubProps {
  role: 'employee' | 'employer' | 'agent';
  dashboardPath: string;
}

type StepState = 'done' | 'open' | 'locked';

const inputClass =
  'w-full px-4 py-2.5 border border-border-default rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 disabled:opacity-60';
const primaryBtn =
  'whitespace-nowrap px-5 py-2.5 bg-[#174B35] hover:bg-[#246D51] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
const secondaryBtn =
  'whitespace-nowrap px-5 py-2.5 border border-gray-300 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium disabled:opacity-50';

const MAX_ADDRESS_BYTES = 5 * 1024 * 1024;

// ---------- Step shell ----------

const StepCard: React.FC<{
  index: number;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  state: StepState;
  lockedHint?: string;
  doneText?: string;
  children?: React.ReactNode;
}> = ({
  index,
  title,
  subtitle,
  icon,
  state,
  lockedHint,
  doneText,
  children,
}) => (
  <section
    aria-label={title}
    className={`bg-surface rounded-lg shadow-sm border p-5 sm:p-6 ${
      state === 'open' ? 'border-[#174B35]/40' : 'border-border-default'
    }`}
  >
    <div className="flex items-start gap-4">
      <div
        className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
          state === 'done'
            ? 'bg-green-50 text-green-600'
            : state === 'open'
              ? 'bg-blue-50 text-blue-600'
              : 'bg-gray-100 text-gray-400 dark:bg-gray-700'
        }`}
      >
        {state === 'done' ? (
          <CheckCircle className="w-5 h-5" />
        ) : state === 'locked' ? (
          <Lock className="w-5 h-5" />
        ) : (
          icon
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-gray-100">
            {index}. {title}
          </h2>
          {state === 'done' && (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">
              Verified
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          {state === 'done' && doneText
            ? doneText
            : state === 'locked' && lockedHint
              ? lockedHint
              : subtitle}
        </p>
        {state === 'open' && <div className="mt-4">{children}</div>}
      </div>
    </div>
  </section>
);

const ErrorBox: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div
      role="alert"
      className="mb-3 bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-lg text-sm"
    >
      {message}
    </div>
  ) : null;

// ---------- Step forms ----------

const NinForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [nin, setNin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{11}$/.test(nin)) {
      setError('NIN must be 11 digits.');
      return;
    }
    try {
      setBusy(true);
      await kycApi.submitNin(nin);
      onDone();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <ErrorBox message={error} />
      <label
        htmlFor="kyc-nin"
        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
      >
        National Identification Number (NIN)
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          id="kyc-nin"
          inputMode="numeric"
          autoComplete="off"
          maxLength={11}
          placeholder="11-digit NIN"
          className={inputClass}
          value={nin}
          onChange={(e) =>
            setNin(e.target.value.replace(/\D/g, '').slice(0, 11))
          }
          disabled={busy}
        />
        <button type="submit" className={primaryBtn} disabled={busy}>
          {busy ? 'Verifying…' : 'Verify NIN'}
        </button>
      </div>
    </form>
  );
};

const SelfieForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const webcamRef = useRef<Webcam>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const capture = () => {
    const shot = webcamRef.current?.getScreenshot();
    if (shot) {
      setImage(shot);
      setCameraOn(false);
    } else {
      setError(
        'Could not capture a photo. Allow camera access or upload a photo instead.'
      );
    }
  };

  const pickFile = (file?: File) => {
    if (!file) return;
    if (!/^image\/(jpeg|png)$/.test(file.type)) {
      setError('Use a JPG or PNG photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result));
    reader.readAsDataURL(file);
  };

  const submit = async () => {
    if (!image) return;
    setError(null);
    try {
      setBusy(true);
      await kycApi.submitSelfie(image);
      onDone();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ErrorBox message={error} />
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
        Take a clear photo of your face in good light. It is matched against
        your NIN photo.
      </p>
      {cameraOn ? (
        <div className="space-y-3">
          <Webcam
            ref={webcamRef}
            audio={false}
            mirrored
            screenshotFormat="image/jpeg"
            screenshotQuality={0.8}
            videoConstraints={{ facingMode: 'user', width: 640, height: 480 }}
            onUserMediaError={() => {
              setCameraOn(false);
              setError('Camera not available. Upload a photo instead.');
            }}
            className="w-full max-w-sm rounded-lg border border-border-default"
          />
          <div className="flex gap-3">
            <button type="button" className={primaryBtn} onClick={capture}>
              Capture
            </button>
            <button
              type="button"
              className={secondaryBtn}
              onClick={() => setCameraOn(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : image ? (
        <div className="space-y-3">
          <img
            src={image}
            alt="Selfie preview"
            className="w-full max-w-sm rounded-lg border border-border-default"
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={primaryBtn}
              onClick={submit}
              disabled={busy}
            >
              {busy ? 'Verifying…' : 'Submit selfie'}
            </button>
            <button
              type="button"
              className={secondaryBtn}
              onClick={() => setImage(null)}
              disabled={busy}
            >
              Retake
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={primaryBtn}
            onClick={() => {
              setError(null);
              setCameraOn(true);
            }}
          >
            Use camera
          </button>
          <button
            type="button"
            className={secondaryBtn}
            onClick={() => fileRef.current?.click()}
          >
            Upload photo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png"
            className="hidden"
            aria-label="Upload selfie photo"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </div>
      )}
    </div>
  );
};

const BankForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [banks, setBanks] = useState<Bank[]>([]);
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    kycApi
      .listBanks()
      .then((res) => setBanks(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  // Changing bank or number invalidates a previous lookup
  useEffect(() => setAccountName(null), [bankCode, accountNumber]);

  const bankName = banks.find((b) => b.code === bankCode)?.name ?? '';

  const resolve = async () => {
    setError(null);
    if (!bankCode) {
      setError('Select your bank.');
      return;
    }
    if (!/^\d{10}$/.test(accountNumber)) {
      setError('Account number must be 10 digits.');
      return;
    }
    try {
      setBusy(true);
      const res = await kycApi.resolveBank(accountNumber, bankCode);
      setAccountName(res.data.account_name);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setError(null);
    try {
      setBusy(true);
      await kycApi.saveBank(accountNumber, bankCode, bankName);
      onDone();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <ErrorBox message={error} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="kyc-bank"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
          >
            Bank
          </label>
          <select
            id="kyc-bank"
            className={inputClass}
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            disabled={busy}
          >
            <option value="">Select bank</option>
            {banks.map((b) => (
              <option key={`${b.code}-${b.name}`} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="kyc-account"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
          >
            Account number
          </label>
          <input
            id="kyc-account"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            placeholder="10-digit account number"
            className={inputClass}
            value={accountNumber}
            onChange={(e) =>
              setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
            }
            disabled={busy}
          />
        </div>
      </div>
      {accountName ? (
        <div className="space-y-3">
          <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-sm text-green-800">
            Account name: <strong>{accountName}</strong>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            The account name must match the name on your NIN.
          </p>
          <button
            type="button"
            className={primaryBtn}
            onClick={save}
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Save bank account'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={primaryBtn}
          onClick={resolve}
          disabled={busy}
        >
          {busy ? 'Checking…' : 'Verify account'}
        </button>
      )}
    </div>
  );
};

const BvnForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [bvn, setBvn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{11}$/.test(bvn)) {
      setError('BVN must be 11 digits.');
      return;
    }
    try {
      setBusy(true);
      await kycApi.submitBvn(bvn);
      onDone();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <ErrorBox message={error} />
      <label
        htmlFor="kyc-bvn"
        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
      >
        Bank Verification Number (BVN)
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          id="kyc-bvn"
          inputMode="numeric"
          autoComplete="off"
          maxLength={11}
          placeholder="11-digit BVN"
          className={inputClass}
          value={bvn}
          onChange={(e) =>
            setBvn(e.target.value.replace(/\D/g, '').slice(0, 11))
          }
          disabled={busy}
        />
        <button type="submit" className={primaryBtn} disabled={busy}>
          {busy ? 'Verifying…' : 'Verify BVN'}
        </button>
      </div>
    </form>
  );
};

const AddressForm: React.FC<{ onDone: () => void; failedBefore: boolean }> = ({
  onDone,
  failedBefore,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    failedBefore
      ? 'Your last document could not be verified. Upload a clearer, recent utility bill.'
      : null
  );

  const pick = (f?: File) => {
    setError(null);
    if (!f) return;
    if (!/^image\/(jpeg|png)$/.test(f.type)) {
      setError('Use a JPG or PNG image of the bill.');
      return;
    }
    if (f.size > MAX_ADDRESS_BYTES) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    setFile(f);
  };

  const submit = async () => {
    if (!file) return;
    setError(null);
    try {
      setBusy(true);
      await kycApi.submitAddress(file);
      onDone();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <ErrorBox message={error} />
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Upload a photo of a recent utility bill (electricity, water, waste)
        showing your name and address. JPG or PNG, max 5 MB.
      </p>
      <input
        type="file"
        accept="image/jpeg,image/png"
        aria-label="Utility bill image"
        onChange={(e) => pick(e.target.files?.[0])}
        disabled={busy}
        className="block text-sm text-gray-700 dark:text-gray-300 file:mr-3 file:px-4 file:py-2 file:rounded-lg file:border-0 file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
      />
      <button
        type="button"
        className={primaryBtn}
        onClick={submit}
        disabled={busy || !file}
      >
        {busy ? 'Verifying…' : 'Submit proof of address'}
      </button>
    </div>
  );
};

// ---------- Hub ----------

const KycHub: React.FC<KycHubProps> = ({ role, dashboardPath }) => {
  const navigate = useNavigate();
  const [hub, setHub] = useState<KycHubData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await kycApi.getHub();
      setHub(res.data);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stepDone = (message: string) => {
    setNotice(message);
    load();
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500"></div>
      </div>
    );
  }

  if (error || !hub) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
        {error || 'Could not load verification status.'}
      </div>
    );
  }

  const kyc = hub.kyc ?? {};
  const needsSelfie = role === 'employee';
  const ninDone = !!kyc.nin_verified_at;
  const selfieDone = !!kyc.selfie_verified_at;
  const identityDone = ninDone && (!needsSelfie || selfieDone);
  const bank =
    hub.bank_accounts.find((b) => b.is_primary && b.verified_at) ??
    hub.bank_accounts.find((b) => b.verified_at);
  const bankDone = !!bank;
  const bvnDone = !!kyc.bvn_verified_at;
  const addressDone =
    kyc.address_status === 'verified' && !!kyc.address_verified_at;

  const state = (done: boolean, ready: boolean): StepState =>
    done ? 'done' : ready ? 'open' : 'locked';

  let index = 0;
  const next = () => ++index;

  return (
    <div className="p-0">
      <div className="mb-4">
        <button
          type="button"
          className="flex items-center text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
          onClick={() => navigate(dashboardPath)}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to dashboard
        </button>
      </div>

      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
            <Shield className="w-4 h-4 text-blue-600" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100">
            KYC Verification
          </h1>
        </div>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
          Verify your identity and bank account to unlock hiring, wallet and
          payments.
        </p>
      </div>

      <div className="bg-surface rounded-lg shadow-sm border border-border-default p-5 mb-5">
        <div className="flex items-center justify-between mb-2 text-sm">
          <span className="font-medium text-gray-800 dark:text-gray-200">
            Level: {hub.kyc_tier_name} (Tier {hub.kyc_tier})
          </span>
          <span className="text-gray-500 dark:text-gray-400">
            {hub.progress_percent}%
          </span>
        </div>
        <div
          className="h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden"
          role="progressbar"
          aria-valuenow={hub.progress_percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-[#174B35] transition-all"
            style={{ width: `${hub.progress_percent}%` }}
          />
        </div>
      </div>

      {notice && (
        <div
          className="mb-5 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm"
          role="status"
        >
          {notice}
        </div>
      )}

      <div className="space-y-4">
        <StepCard
          index={next()}
          title="NIN"
          subtitle="Confirm your identity with your National Identification Number."
          doneText="Your NIN is verified."
          icon={<IdCard className="w-5 h-5" />}
          state={state(ninDone, true)}
        >
          <NinForm onDone={() => stepDone('NIN verified.')} />
        </StepCard>

        {needsSelfie && (
          <StepCard
            index={next()}
            title="Selfie"
            subtitle="Match your face to your NIN photo."
            lockedHint="Verify your NIN first."
            doneText="Your selfie matches your NIN."
            icon={<Camera className="w-5 h-5" />}
            state={state(selfieDone, ninDone)}
          >
            <SelfieForm onDone={() => stepDone('Selfie verified.')} />
          </StepCard>
        )}

        <StepCard
          index={next()}
          title="Bank account"
          subtitle="Add a bank account in your name. Unlocks wallet top-up, transfers and payroll."
          lockedHint="Complete identity verification first."
          doneText={
            bank
              ? `${bank.bank_name ?? 'Bank'} ${bank.account_number}${bank.account_name ? ` · ${bank.account_name}` : ''}`
              : undefined
          }
          icon={<Landmark className="w-5 h-5" />}
          state={state(bankDone, identityDone)}
        >
          <BankForm onDone={() => stepDone('Bank account verified.')} />
        </StepCard>

        <StepCard
          index={next()}
          title="BVN"
          subtitle="Needed for salary advance."
          lockedHint="Add a verified bank account first."
          doneText="Your BVN is verified."
          icon={<CreditCard className="w-5 h-5" />}
          state={state(bvnDone, bankDone)}
        >
          <BvnForm onDone={() => stepDone('BVN verified.')} />
        </StepCard>

        <StepCard
          index={next()}
          title="Proof of address"
          subtitle="Get the Trust+ badge with a recent utility bill."
          lockedHint="Add a verified bank account first."
          doneText="Your address is verified."
          icon={<FileText className="w-5 h-5" />}
          state={state(addressDone, bankDone)}
        >
          <AddressForm
            failedBefore={kyc.address_status === 'failed'}
            onDone={() => stepDone('Proof of address verified.')}
          />
        </StepCard>
      </div>
    </div>
  );
};

export default KycHub;
