import axiosInstance from './axiosConfig';

export type KycStepStatus =
  | 'not_started'
  | 'in_progress'
  | 'processing'
  | 'verified'
  | 'failed';

export interface KycRecord {
  nin_verified_at?: string | null;
  selfie_verified_at?: string | null;
  bvn_verified_at?: string | null;
  address_status?: string | null;
  address_verified_at?: string | null;
}

export interface KycBankAccount {
  id: number;
  bank_name?: string | null;
  bank_code: string;
  account_number: string; // masked by the API, e.g. ******6789
  account_name?: string | null;
  is_primary?: boolean;
  verified_at?: string | null;
}

export interface KycHub {
  kyc: KycRecord | null;
  bank_accounts: KycBankAccount[];
  kyc_tier: number;
  kyc_tier_name: string;
  progress_percent: number;
  steps: Record<
    'identity' | 'payments' | 'trust',
    { name: string; status: KycStepStatus }
  >;
  next_step: string | null;
  can: { hire: boolean; wallet_topup: boolean; salary_advance: boolean };
}

export interface Bank {
  name: string;
  code: string;
}

type ApiResponse<T> = { status: boolean; message: string; data: T };

const kycApi = {
  getHub: async () =>
    (await axiosInstance.get<ApiResponse<KycHub>>('/user-kyc')).data,

  submitNin: async (nin: string) =>
    (
      await axiosInstance.post<ApiResponse<KycRecord>>('/user-kyc', {
        number: nin,
      })
    ).data,

  /** JPEG/PNG as base64 or data URI */
  submitSelfie: async (imageBase64: string) =>
    (
      await axiosInstance.post<ApiResponse<KycRecord>>('/user-kyc/selfie', {
        selfie_image: imageBase64,
      })
    ).data,

  submitBvn: async (bvn: string) =>
    (await axiosInstance.post<ApiResponse<KycRecord>>('/user-kyc/bvn', { bvn }))
      .data,

  /** Utility bill image (jpg/png, max 5 MB) */
  submitAddress: async (file: File) => {
    const form = new FormData();
    form.append('document', file);
    return (
      await axiosInstance.post<ApiResponse<KycRecord>>(
        '/user-kyc/address',
        form,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        }
      )
    ).data;
  },

  listBanks: async () =>
    (await axiosInstance.get<ApiResponse<Bank[]>>('/banks')).data,

  resolveBank: async (accountNumber: string, bankCode: string) =>
    (
      await axiosInstance.post<
        ApiResponse<{ account_name: string; account_number: string }>
      >('/user-bank-accounts/resolve', {
        account_number: accountNumber,
        bank_code: bankCode,
      })
    ).data,

  saveBank: async (accountNumber: string, bankCode: string, bankName: string) =>
    (
      await axiosInstance.post<ApiResponse<KycBankAccount>>(
        '/user-bank-accounts',
        {
          account_number: accountNumber,
          bank_code: bankCode,
          bank_name: bankName,
        }
      )
    ).data,
};

export default kycApi;
