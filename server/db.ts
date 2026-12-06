import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import QRCode from 'qrcode';
import type {
  MemberRecord,
  MemberStatus,
  OrgDashboard,
  PeyMethod,
} from '../shared/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'aldia.db'));

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    city TEXT NOT NULL,
    billing_period TEXT NOT NULL,
    default_fee_mxn REAL NOT NULL,
    default_plan_label TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    full_name TEXT NOT NULL,
    plan_label TEXT NOT NULL,
    phone_number TEXT NOT NULL,
    monthly_fee_mxn REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    active_payment_id TEXT,
    last_method TEXT,
    charged_amount_mxn REAL,
    is_demo_peso_mode INTEGER NOT NULL DEFAULT 0,
    pey_transaction_id TEXT,
    pey_codi_id TEXT,
    pey_qr_id TEXT,
    pey_qr_data_url TEXT,
    num_ref TEXT,
    access_pass_qr_data_url TEXT,
    access_code TEXT,
    webhook_deliveries INTEGER NOT NULL DEFAULT 0,
    idempotency_blocked INTEGER NOT NULL DEFAULT 0,
    paid_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_members_org ON members(org_id);
  CREATE INDEX IF NOT EXISTS idx_members_tx ON members(pey_transaction_id);
  CREATE INDEX IF NOT EXISTS idx_members_qr ON members(pey_qr_id);

  CREATE TABLE IF NOT EXISTS processed_webhooks (
    idempotency_key TEXT PRIMARY KEY,
    webhook_id TEXT,
    transaction_id TEXT,
    member_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    raw_payload TEXT NOT NULL,
    received_at TEXT NOT NULL
  );
`);

interface OrgSeed {
  id: string;
  name: string;
  category: string;
  city: string;
  billingPeriod: string;
  defaultFeeMxn: number;
  defaultPlanLabel: string;
  members: Array<{
    fullName: string;
    planLabel: string;
    phoneNumber: string;
    monthlyFeeMxn: number;
    initiallyPaid?: boolean;
  }>;
}

const ORG_SEEDS: OrgSeed[] = [
  {
    id: 'gym-fuerza',
    name: 'Gym Fuerza Barrio',
    category: 'Gimnasio',
    city: 'CDMX',
    billingPeriod: 'Diciembre 2026',
    defaultFeeMxn: 550,
    defaultPlanLabel: 'Plan Completo',
    members: [
      { fullName: 'Fernanda Ríos', planLabel: 'Plan Completo', phoneNumber: '5500001001', monthlyFeeMxn: 550, initiallyPaid: true },
      { fullName: 'Alejandro Vega', planLabel: 'Plan Mañanas', phoneNumber: '5500001002', monthlyFeeMxn: 420, initiallyPaid: true },
      { fullName: 'Mariana Torres', planLabel: 'Plan Completo', phoneNumber: '5500001003', monthlyFeeMxn: 550 },
      { fullName: 'Carlos Mendoza', planLabel: 'Plan Completo + Box', phoneNumber: '5500001004', monthlyFeeMxn: 690 },
      { fullName: 'Lucía Navarro', planLabel: 'Plan Mañanas', phoneNumber: '5500001005', monthlyFeeMxn: 420 },
    ],
  },
  {
    id: 'academia-ritmo',
    name: 'Academia Ritmo & Danza',
    category: 'Academia',
    city: 'Guadalajara',
    billingPeriod: 'Diciembre 2026',
    defaultFeeMxn: 680,
    defaultPlanLabel: 'Salsa & Bachata',
    members: [
      { fullName: 'Valentina Cruz', planLabel: 'Salsa & Bachata', phoneNumber: '3300002001', monthlyFeeMxn: 680, initiallyPaid: true },
      { fullName: 'Emiliano Soto', planLabel: 'Urbano Intermedio', phoneNumber: '3300002002', monthlyFeeMxn: 680 },
      { fullName: 'Renata Chávez', planLabel: 'Pase Ilimitado', phoneNumber: '3300002003', monthlyFeeMxn: 950 },
      { fullName: 'Mateo Aguilar', planLabel: 'Salsa & Bachata', phoneNumber: '3300002004', monthlyFeeMxn: 680 },
      { fullName: 'Ximena Ibarra', planLabel: 'Contemporáneo', phoneNumber: '3300002005', monthlyFeeMxn: 650 },
    ],
  },
  {
    id: 'condo-parque',
    name: 'Condominio Parque Sur',
    category: 'Condominio',
    city: 'Puebla',
    billingPeriod: 'Diciembre 2026',
    defaultFeeMxn: 1200,
    defaultPlanLabel: 'Mantenimiento',
    members: [
      { fullName: 'Depto 101 · Familia Morales', planLabel: 'Torre A · Mantenimiento', phoneNumber: '2200003001', monthlyFeeMxn: 1200, initiallyPaid: true },
      { fullName: 'Depto 204 · Roberto Díaz', planLabel: 'Torre A · Mantenimiento', phoneNumber: '2200003002', monthlyFeeMxn: 1200, initiallyPaid: true },
      { fullName: 'Depto 302 · Patricia Luna', planLabel: 'Torre B · Mantenimiento', phoneNumber: '2200003003', monthlyFeeMxn: 1200 },
      { fullName: 'Depto 405 · Jorge Ortega', planLabel: 'Torre B · + Estacionamiento', phoneNumber: '2200003004', monthlyFeeMxn: 1450 },
      { fullName: 'Depto 501 · Andrea Salas', planLabel: 'Penthouse · Mantenimiento', phoneNumber: '2200003005', monthlyFeeMxn: 1650 },
    ],
  },
];

async function generateAccessPassQr(memberId: string, orgId: string, fullName: string, accessCode: string): Promise<string> {
  return QRCode.toDataURL(
    JSON.stringify({ app: 'AlDia', memberId, orgId, fullName, accessCode }),
    { width: 240, margin: 2, color: { dark: '#102A26', light: '#FFFFFF' } }
  );
}

async function insertSeedMembers(seed: OrgSeed): Promise<void> {
  const now = new Date().toISOString();
  for (let i = 0; i < seed.members.length; i++) {
    const m = seed.members[i];
    const id = `mem_${seed.id}_${i + 1}`;
    const isPaid = Boolean(m.initiallyPaid);
    const accessCode = isPaid ? `AD-${String(1000 + i * 73).slice(0, 4)}` : null;
    const passQr = isPaid && accessCode ? await generateAccessPassQr(id, seed.id, m.fullName, accessCode) : null;

    db.prepare(`
      INSERT INTO members (
        id, org_id, full_name, plan_label, phone_number, monthly_fee_mxn, status,
        last_method, charged_amount_mxn, is_demo_peso_mode, num_ref,
        access_pass_qr_data_url, access_code, webhook_deliveries, idempotency_blocked, paid_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      seed.id,
      m.fullName,
      m.planLabel,
      m.phoneNumber,
      m.monthlyFeeMxn,
      isPaid ? 'paid' : 'pending',
      isPaid ? 'pn' : null,
      isPaid ? m.monthlyFeeMxn : null,
      isPaid ? String(200000 + i) : null,
      passQr,
      accessCode,
      isPaid ? 1 : 0,
      isPaid ? now : null,
      now
    );
  }
}

export async function ensureSeeded(): Promise<void> {
  const existing = db.prepare('SELECT COUNT(*) as c FROM organizations').get() as { c: number };
  if (existing.c > 0) return;

  for (const seed of ORG_SEEDS) {
    db.prepare(`
      INSERT INTO organizations (id, name, category, city, billing_period, default_fee_mxn, default_plan_label)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      seed.id,
      seed.name,
      seed.category,
      seed.city,
      seed.billingPeriod,
      seed.defaultFeeMxn,
      seed.defaultPlanLabel
    );
    await insertSeedMembers(seed);
  }
}

function mapMemberRow(row: Record<string, unknown>): MemberRecord {
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    fullName: String(row.full_name),
    planLabel: String(row.plan_label),
    phoneNumber: String(row.phone_number),
    monthlyFeeMxn: Number(row.monthly_fee_mxn),
    status: String(row.status) as MemberStatus,
    activePaymentId: row.active_payment_id ? String(row.active_payment_id) : null,
    lastMethod: row.last_method ? (String(row.last_method) as PeyMethod) : null,
    chargedAmountMxn: row.charged_amount_mxn !== null ? Number(row.charged_amount_mxn) : null,
    isDemoPesoMode: Boolean(row.is_demo_peso_mode),
    peyTransactionId: row.pey_transaction_id ? String(row.pey_transaction_id) : null,
    peyCodiId: row.pey_codi_id ? String(row.pey_codi_id) : null,
    peyQrId: row.pey_qr_id ? String(row.pey_qr_id) : null,
    peyQrDataUrl: row.pey_qr_data_url ? String(row.pey_qr_data_url) : null,
    numRef: row.num_ref ? String(row.num_ref) : null,
    accessPassQrDataUrl: row.access_pass_qr_data_url ? String(row.access_pass_qr_data_url) : null,
    accessCode: row.access_code ? String(row.access_code) : null,
    webhookDeliveries: Number(row.webhook_deliveries || 0),
    idempotencyBlocked: Number(row.idempotency_blocked || 0),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    createdAt: String(row.created_at),
  };
}

export function listOrgsSummary(): Array<{
  id: string;
  name: string;
  category: string;
  city: string;
  billingPeriod: string;
}> {
  const rows = db
    .prepare('SELECT id, name, category, city, billing_period FROM organizations')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    category: String(r.category),
    city: String(r.city),
    billingPeriod: String(r.billing_period),
  }));
}

export function getOrgDashboard(orgId: string): OrgDashboard | null {
  const oRow = db
    .prepare('SELECT * FROM organizations WHERE id = ?')
    .get(orgId) as Record<string, unknown> | undefined;
  if (!oRow) return null;

  const memberRows = db
    .prepare('SELECT * FROM members WHERE org_id = ? ORDER BY rowid ASC')
    .all(orgId) as Record<string, unknown>[];
  const members = memberRows.map(mapMemberRow);

  const totalExpectedMxn = round2(members.reduce((acc, m) => acc + m.monthlyFeeMxn, 0));
  const paidMembers = members.filter((m) => m.status === 'paid');
  const totalCollectedMxn = round2(paidMembers.reduce((acc, m) => acc + m.monthlyFeeMxn, 0));
  const savedCommissionMxn = round2(
    paidMembers.reduce((acc, m) => acc + m.monthlyFeeMxn * 0.036 + 3, 0)
  );

  return {
    id: String(oRow.id),
    name: String(oRow.name),
    category: String(oRow.category),
    city: String(oRow.city),
    billingPeriod: String(oRow.billing_period),
    defaultFeeMxn: Number(oRow.default_fee_mxn),
    defaultPlanLabel: String(oRow.default_plan_label),
    members,
    totalExpectedMxn,
    totalCollectedMxn,
    paidCount: paidMembers.length,
    pendingCount: members.filter((m) => m.status === 'pending').length,
    requestedCount: members.filter((m) => m.status === 'requested').length,
    savedCommissionMxn,
  };
}

export function getMemberById(memberId: string): MemberRecord | null {
  const row = db
    .prepare('SELECT * FROM members WHERE id = ?')
    .get(memberId) as Record<string, unknown> | undefined;
  return row ? mapMemberRow(row) : null;
}

export function addMember(
  orgId: string,
  params: { fullName: string; planLabel: string; phoneNumber: string; monthlyFeeMxn: number }
): MemberRecord {
  const id = `mem_${crypto.randomBytes(4).toString('hex')}`;
  const cleanPhone = params.phoneNumber.replace(/\D/g, '').slice(-10);
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO members (
      id, org_id, full_name, plan_label, phone_number, monthly_fee_mxn, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    id,
    orgId,
    params.fullName.trim().slice(0, 60),
    params.planLabel.trim().slice(0, 40),
    cleanPhone,
    round2(params.monthlyFeeMxn),
    now
  );

  return getMemberById(id)!;
}

export function markMemberPaymentRequested(
  memberId: string,
  meta: {
    activePaymentId: string;
    lastMethod: PeyMethod;
    phoneNumber?: string;
    chargedAmountMxn: number;
    isDemoPesoMode: boolean;
    peyTransactionId?: string | null;
    peyCodiId?: string | null;
    peyQrId?: string | null;
    peyQrDataUrl?: string | null;
    numRef: string;
  }
): MemberRecord | null {
  db.prepare(`
    UPDATE members SET
      status = CASE WHEN status = 'paid' THEN 'paid' ELSE 'requested' END,
      active_payment_id = ?,
      last_method = ?,
      phone_number = COALESCE(?, phone_number),
      charged_amount_mxn = ?,
      is_demo_peso_mode = ?,
      pey_transaction_id = COALESCE(?, pey_transaction_id),
      pey_codi_id = COALESCE(?, pey_codi_id),
      pey_qr_id = COALESCE(?, pey_qr_id),
      pey_qr_data_url = COALESCE(?, pey_qr_data_url),
      num_ref = ?
    WHERE id = ?
  `).run(
    meta.activePaymentId,
    meta.lastMethod,
    meta.phoneNumber ?? null,
    round2(meta.chargedAmountMxn),
    meta.isDemoPesoMode ? 1 : 0,
    meta.peyTransactionId ?? null,
    meta.peyCodiId ?? null,
    meta.peyQrId ?? null,
    meta.peyQrDataUrl ?? null,
    meta.numRef,
    memberId
  );

  return getMemberById(memberId);
}

export function findMemberForWebhook(params: {
  memberId?: string;
  transactionId?: string;
  qrId?: string;
  numRef?: string;
}): MemberRecord | null {
  if (params.memberId) {
    const byId = getMemberById(params.memberId);
    if (byId) return byId;
  }
  if (params.transactionId) {
    const row = db
      .prepare('SELECT * FROM members WHERE pey_transaction_id = ?')
      .get(params.transactionId) as Record<string, unknown> | undefined;
    if (row) return mapMemberRow(row);
  }
  if (params.qrId) {
    const row = db
      .prepare('SELECT * FROM members WHERE pey_qr_id = ?')
      .get(params.qrId) as Record<string, unknown> | undefined;
    if (row) return mapMemberRow(row);
  }
  if (params.numRef) {
    const row = db
      .prepare('SELECT * FROM members WHERE num_ref = ?')
      .get(params.numRef) as Record<string, unknown> | undefined;
    if (row) return mapMemberRow(row);
  }
  return null;
}

export async function confirmMemberPaymentIdempotently(params: {
  idempotencyKey: string;
  webhookId: string;
  transactionId?: string;
  eventType: string;
  memberId: string;
  rawPayload: string;
}): Promise<{ isDuplicate: boolean; member: MemberRecord | null; org: OrgDashboard | null }> {
  const existing = db
    .prepare('SELECT idempotency_key FROM processed_webhooks WHERE idempotency_key = ?')
    .get(params.idempotencyKey);

  const before = getMemberById(params.memberId);
  if (!before) return { isDuplicate: false, member: null, org: null };

  if (existing || before.status === 'paid') {
    db.prepare(
      'UPDATE members SET webhook_deliveries = webhook_deliveries + 1, idempotency_blocked = idempotency_blocked + 1 WHERE id = ?'
    ).run(params.memberId);

    return {
      isDuplicate: true,
      member: getMemberById(params.memberId),
      org: getOrgDashboard(before.orgId),
    };
  }

  const now = new Date().toISOString();
  const accessCode = `AD-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const passQr = await generateAccessPassQr(before.id, before.orgId, before.fullName, accessCode);

  db.prepare(`
    INSERT INTO processed_webhooks (idempotency_key, webhook_id, transaction_id, member_id, event_type, raw_payload, received_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.idempotencyKey,
    params.webhookId,
    params.transactionId || null,
    params.memberId,
    params.eventType,
    params.rawPayload,
    now
  );

  db.prepare(`
    UPDATE members SET
      status = 'paid',
      pey_transaction_id = COALESCE(?, pey_transaction_id),
      access_pass_qr_data_url = ?,
      access_code = ?,
      paid_at = ?,
      webhook_deliveries = webhook_deliveries + 1
    WHERE id = ?
  `).run(params.transactionId || null, passQr, accessCode, now, params.memberId);

  return {
    isDuplicate: false,
    member: getMemberById(params.memberId),
    org: getOrgDashboard(before.orgId),
  };
}

export async function resetOrganization(orgId: string): Promise<OrgDashboard | null> {
  const seed = ORG_SEEDS.find((s) => s.id === orgId);
  if (!seed) return null;

  db.prepare(
    'DELETE FROM processed_webhooks WHERE member_id IN (SELECT id FROM members WHERE org_id = ?)'
  ).run(orgId);
  db.prepare('DELETE FROM members WHERE org_id = ?').run(orgId);
  await insertSeedMembers(seed);

  return getOrgDashboard(orgId);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
