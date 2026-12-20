export type Cycle = "weekly" | "monthly" | "quarterly" | "yearly";
export type Subscription = {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  currency: string;
  billing_cycle: Cycle;
  renewal_date: string;
  category: string;
  notes: string | null;
  created_at: string;
};
export const monthlyCost = (s: Subscription) => {
  const factor: Record<Cycle, number> = {
    weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12
  };
  return Number(s.amount) * factor[s.billing_cycle];
};
