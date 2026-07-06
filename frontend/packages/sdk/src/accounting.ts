import { client } from './client';

export interface TrialBalanceAccount {
  id: string;
  account_number: string;
  account_name: string;
  account_type: string;
  normal_balance: string;
  total_debit: number;
  total_credit: number;
}

export interface RevenueData {
  date: string;
  revenue: number;
}

export const getTrialBalance = async (): Promise<TrialBalanceAccount[]> => {
  const response = await client.get<{ success: boolean; data: TrialBalanceAccount[] }>(
    '/accounting/trial-balance'
  );
  return response.data.data || [];
};

export const getRevenueReport = async (): Promise<RevenueData[]> => {
  const response = await client.get<{ success: boolean; data: RevenueData[] }>('/analytics/revenue');
  return response.data.data || [];
};

export const getCashBalance = async (): Promise<number> => {
  try {
    const accounts = await getTrialBalance();
    const cashAccount = accounts.find((a) => a.account_number === '1000');
    if (cashAccount) {
      return cashAccount.total_debit - cashAccount.total_credit;
    }
    return 0;
  } catch {
    return 0;
  }
};

export const getTotalRevenue = async (): Promise<number> => {
  try {
    const revenue = await getRevenueReport();
    return revenue.reduce((sum, day) => sum + (day.revenue || 0), 0);
  } catch {
    return 0;
  }
};
