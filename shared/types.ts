export type MemberStatus = 'pending' | 'requested' | 'paid';
export type PeyMethod = 'pn' | 'qr';

export interface MemberRecord {
  id: string;
  orgId: string;
  fullName: string;
  planLabel: string;
  phoneNumber: string;
  monthlyFeeMxn: number;
  status: MemberStatus;
  activePaymentId: string | null;
  lastMethod: PeyMethod | null;
  chargedAmountMxn: number | null;
  isDemoPesoMode: boolean;
  peyTransactionId: string | null;
  peyCodiId: string | null;
  peyQrId: string | null;
  peyQrDataUrl: string | null;
  numRef: string | null;
  accessPassQrDataUrl: string | null;
  accessCode: string | null;
  webhookDeliveries: number;
  idempotencyBlocked: number;
  paidAt: string | null;
  createdAt: string;
}

export interface OrgDashboard {
  id: string;
  name: string;
  category: string;
  city: string;
  billingPeriod: string;
  defaultFeeMxn: number;
  defaultPlanLabel: string;
  members: MemberRecord[];
  totalExpectedMxn: number;
  totalCollectedMxn: number;
  paidCount: number;
  pendingCount: number;
  requestedCount: number;
  savedCommissionMxn: number;
}

export interface SystemConfigStatus {
  peyMode: 'production' | 'sandbox';
  hasWebhookSecret: boolean;
  publicBaseUrl: string;
  webhookEndpoint: string;
  githubRepoUrl?: string;
}
