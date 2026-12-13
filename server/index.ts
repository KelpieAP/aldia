import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import QRCode from 'qrcode';
import { PeyClient } from './peyClient.js';
import type { PeyMethod, SystemConfigStatus } from '../shared/types.js';
import {
  addMember,
  confirmMemberPaymentIdempotently,
  ensureSeeded,
  findMemberForWebhook,
  getMemberById,
  getOrgDashboard,
  listOrgsSummary,
  markMemberPaymentRequested,
  resetOrganization,
} from './db.js';
import { orgHub } from './events.js';

const PORT = Number(process.env.PORT || 3004);
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const GITHUB_REPO_URL = (process.env.GITHUB_REPO_URL || '').trim();

const peyClient = new PeyClient({
  apiKey: process.env.PEY_API_KEY,
  webhookSecret: process.env.PEY_WEBHOOK_SECRET,
  bankAccountId: process.env.PEY_BANK_ACCOUNT_ID,
});

const app = express();
app.use(cors());

/**
 * 1. WEBHOOK OFICIAL DE PEY (Standard Webhooks)
 */
app.post(
  '/api/webhooks/pey',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {});

    try {
      const { verified, webhookId, payload } = peyClient.verifyWebhook(rawBody, req.headers);

      const metadataMemberId =
        payload.metadata && typeof payload.metadata.memberId === 'string'
          ? payload.metadata.memberId
          : undefined;

      const member = findMemberForWebhook({
        memberId: metadataMemberId,
        transactionId: payload.transactionId,
        qrId: payload.codiQrId || payload.id,
        numRef: payload.numRef,
      });

      if (!member) {
        res.status(200).json({ received: true, matched: false, webhookId });
        return;
      }

      const idempotencyKey = payload.transactionId
        ? `tx:${payload.transactionId}`
        : `wh:${webhookId}`;

      const result = await confirmMemberPaymentIdempotently({
        idempotencyKey,
        webhookId,
        transactionId: payload.transactionId,
        eventType: payload.type || 'codi.payment_received',
        memberId: member.id,
        rawPayload: rawBody,
      });

      if (result.isDuplicate) {
        if (result.member && result.org) {
          orgHub.emit(result.member.orgId, 'idempotency_blocked', {
            member: result.member,
            org: result.org,
          });
        }
        res.status(200).json({
          received: true,
          idempotentSkip: true,
          message: 'Mensualidad ya conciliada previamente; duplicado ignorado.',
        });
        return;
      }

      if (result.member && result.org) {
        orgHub.emit(result.member.orgId, 'member_paid', {
          member: result.member,
          org: result.org,
          verified,
        });
      }

      res.status(200).json({
        received: true,
        verified,
        memberId: result.member?.id,
        status: result.member?.status,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Firma de webhook inválida';
      res.status(400).json({ error: msg });
    }
  }
);

app.use(express.json({ limit: '1mb' }));

/**
 * 2. CONFIGURACIÓN DEL SISTEMA
 */
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'aldia',
    peyMode: peyClient.isProduction ? 'production' : 'sandbox',
    hasWebhookSecret: peyClient.hasWebhookSecret,
  });
});

app.get('/api/config', (_req, res) => {
  const status: SystemConfigStatus = {
    peyMode: peyClient.isProduction ? 'production' : 'sandbox',
    hasWebhookSecret: peyClient.hasWebhookSecret,
    publicBaseUrl: PUBLIC_BASE_URL,
    webhookEndpoint: `${PUBLIC_BASE_URL}/api/webhooks/pey`,
    githubRepoUrl: GITHUB_REPO_URL || undefined,
  };
  res.json(status);
});

/**
 * 3. ORGANIZACIONES Y SOCIOS
 */
app.get('/api/orgs', (_req, res) => {
  res.json({ orgs: listOrgsSummary() });
});

app.get('/api/orgs/:id', (req, res) => {
  const org = getOrgDashboard(req.params.id);
  if (!org) {
    res.status(404).json({ error: 'Organización no encontrada.' });
    return;
  }
  res.json({ org });
});

app.get('/api/orgs/:id/stream', (req, res) => {
  const org = getOrgDashboard(req.params.id);
  if (!org) {
    res.status(404).json({ error: 'Organización no encontrada.' });
    return;
  }
  const unsubscribe = orgHub.subscribe(org.id, res);
  req.on('close', unsubscribe);
});

app.post('/api/orgs/:id/members', (req, res) => {
  const org = getOrgDashboard(req.params.id);
  if (!org) {
    res.status(404).json({ error: 'Organización no encontrada.' });
    return;
  }
  const { fullName, planLabel, phoneNumber, monthlyFeeMxn } = req.body as {
    fullName?: string;
    planLabel?: string;
    phoneNumber?: string;
    monthlyFeeMxn?: number;
  };
  const cleanPhone = (phoneNumber || '').replace(/\D/g, '').slice(-10);
  if (!fullName || !fullName.trim() || !/^[0-9]{10}$/.test(cleanPhone)) {
    res.status(400).json({ error: 'Ingresa nombre completo y celular de 10 dígitos.' });
    return;
  }

  const member = addMember(org.id, {
    fullName: fullName.trim(),
    planLabel: planLabel?.trim() || org.defaultPlanLabel,
    phoneNumber: cleanPhone,
    monthlyFeeMxn: Number(monthlyFeeMxn) > 0 ? Number(monthlyFeeMxn) : org.defaultFeeMxn,
  });

  const updated = getOrgDashboard(org.id)!;
  orgHub.emit(org.id, 'org_updated', { org: updated });
  res.status(201).json({ member, org: updated });
});

app.post('/api/orgs/:id/reset', async (req, res) => {
  const org = await resetOrganization(req.params.id);
  if (!org) {
    res.status(404).json({ error: 'Organización no encontrada.' });
    return;
  }
  orgHub.emit(org.id, 'org_updated', { org });
  res.json({ org });
});

/**
 * 4. COBRANZA MASIVA EN 1 CLIC (ENVÍA CODI PUSH A TODOS LOS PENDIENTES)
 */
app.post('/api/orgs/:id/charge-pending', async (req, res) => {
  const org = getOrgDashboard(req.params.id);
  if (!org) {
    res.status(404).json({ error: 'Organización no encontrada.' });
    return;
  }
  const isDemoPesoMode = Boolean((req.body as { isDemoPesoMode?: boolean })?.isDemoPesoMode);
  const pendingMembers = org.members.filter((m) => m.status === 'pending');

  let sentCount = 0;
  const errors: string[] = [];

  for (const m of pendingMembers) {
    const amount = isDemoPesoMode ? 0.01 : m.monthlyFeeMxn;
    const numRef = String(Math.floor(1000000 + Math.random() * 8999999)).slice(0, 7);
    const concept = `${org.name} ${org.billingPeriod}`.slice(0, 40);

    try {
      const push = await peyClient.createPushNotification({
        amount,
        phoneNumber: m.phoneNumber,
        concept,
        expiration: 360,
        numRef,
        metadata: { memberId: m.id, orgId: org.id },
      });

      markMemberPaymentRequested(m.id, {
        activePaymentId: `pay_${crypto.randomBytes(4).toString('hex')}`,
        lastMethod: 'pn',
        chargedAmountMxn: amount,
        isDemoPesoMode,
        peyTransactionId: push.transactionId,
        peyCodiId: push.codiId,
        numRef,
      });
      sentCount++;
    } catch (err) {
      errors.push(`${m.fullName}: ${err instanceof Error ? err.message : 'Error'}`);
    }
  }

  const updated = getOrgDashboard(org.id)!;
  orgHub.emit(org.id, 'org_updated', { org: updated });
  res.json({ sentCount, errors, org: updated });
});

/**
 * 5. COBRAR A UN SOCIO INDIVIDUAL (PUSH /codi/pn O QR /codi/qr)
 */
app.post('/api/members/:id/charge', async (req, res) => {
  const member = getMemberById(req.params.id);
  if (!member) {
    res.status(404).json({ error: 'Socio no encontrado.' });
    return;
  }
  if (member.status === 'paid') {
    res.status(400).json({ error: 'Esta mensualidad ya está pagada.' });
    return;
  }

  const org = getOrgDashboard(member.orgId)!;
  const { peyMethod, phoneNumber, isDemoPesoMode } = req.body as {
    peyMethod?: PeyMethod;
    phoneNumber?: string;
    isDemoPesoMode?: boolean;
  };

  const method: PeyMethod = peyMethod === 'qr' ? 'qr' : 'pn';
  const useDemoPeso = Boolean(isDemoPesoMode);
  const amount = useDemoPeso ? 0.01 : member.monthlyFeeMxn;
  const targetPhone = (phoneNumber || member.phoneNumber).replace(/\D/g, '').slice(-10);
  const numRef = String(Math.floor(1000000 + Math.random() * 8999999)).slice(0, 7);
  const concept = `${org.name} ${member.planLabel}`.slice(0, 40);
  const activePaymentId = `pay_${crypto.randomBytes(4).toString('hex')}`;

  try {
    if (method === 'pn') {
      const push = await peyClient.createPushNotification({
        amount,
        phoneNumber: targetPhone,
        concept,
        expiration: 360,
        numRef,
        metadata: { memberId: member.id, orgId: org.id },
      });

      const updatedMember = markMemberPaymentRequested(member.id, {
        activePaymentId,
        lastMethod: 'pn',
        phoneNumber: targetPhone,
        chargedAmountMxn: amount,
        isDemoPesoMode: useDemoPeso,
        peyTransactionId: push.transactionId,
        peyCodiId: push.codiId,
        numRef,
      })!;

      const updatedOrg = getOrgDashboard(org.id)!;
      orgHub.emit(org.id, 'org_updated', { org: updatedOrg });
      res.json({ member: updatedMember, org: updatedOrg });
      return;
    }

    const qr = await peyClient.createQrCharge({
      amount,
      concept,
      expiration: 600,
      numRef,
      metadata: { memberId: member.id, orgId: org.id },
    });

    const updatedMember = markMemberPaymentRequested(member.id, {
      activePaymentId,
      lastMethod: 'qr',
      chargedAmountMxn: amount,
      isDemoPesoMode: useDemoPeso,
      peyQrId: qr.id,
      peyQrDataUrl: qr.qrDataUrl,
      numRef,
    })!;

    const updatedOrg = getOrgDashboard(org.id)!;
    orgHub.emit(org.id, 'org_updated', { org: updatedOrg });
    res.json({ member: updatedMember, org: updatedOrg });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error generando cobro CoDi' });
  }
});

/**
 * 6. VERIFICACIÓN DE ESTATUS EN PEY (FALLBACK PARA LOCALHOST)
 */
app.post('/api/members/:id/check-status', async (req, res) => {
  const member = getMemberById(req.params.id);
  if (!member) {
    res.status(404).json({ error: 'Socio no encontrado.' });
    return;
  }
  if (member.status === 'paid') {
    res.json({ paid: true, member, org: getOrgDashboard(member.orgId) });
    return;
  }
  if (!peyClient.isProduction) {
    res.json({ paid: false, member });
    return;
  }

  try {
    const check =
      member.lastMethod === 'pn' && member.peyTransactionId
        ? await peyClient.checkPushTransactionStatus(member.peyTransactionId)
        : member.lastMethod === 'qr' && member.peyQrId
          ? await peyClient.checkQrTransactionStatus(member.peyQrId)
          : { paid: false };

    if (!check.paid) {
      res.json({ paid: false, member });
      return;
    }

    const txId = check.transactionId || member.peyTransactionId || `poll_${member.id}`;
    const result = await confirmMemberPaymentIdempotently({
      idempotencyKey: `tx:${txId}`,
      webhookId: `poll_${Date.now()}`,
      transactionId: txId,
      eventType: member.lastMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received',
      memberId: member.id,
      rawPayload: JSON.stringify(check.raw || { polled: true, txId }),
    });

    if (!result.isDuplicate && result.member && result.org) {
      orgHub.emit(member.orgId, 'member_paid', {
        member: result.member,
        org: result.org,
        verified: true,
      });
    }

    res.json({ paid: true, member: result.member, org: result.org });
  } catch {
    res.json({ paid: false, member });
  }
});

/**
 * 7. CONFIRMACIÓN SANDBOX LOCAL (BLOQUEADA CON 403 EN PRODUCCIÓN)
 */
app.post('/api/members/:id/sandbox-confirm', async (req, res) => {
  if (peyClient.isProduction) {
    res.status(403).json({
      error: 'Deshabilitado en producción. La mensualidad se concilia únicamente por webhook de pey.',
    });
    return;
  }

  const member = getMemberById(req.params.id);
  if (!member) {
    res.status(404).json({ error: 'Socio no encontrado.' });
    return;
  }

  const txId =
    member.peyTransactionId || `01SBX${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
  const eventType =
    member.lastMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received';

  const result = await confirmMemberPaymentIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `msg_sbx_${crypto.randomBytes(4).toString('hex')}`,
    transactionId: txId,
    eventType,
    memberId: member.id,
    rawPayload: JSON.stringify({ transactionId: txId, sandbox: true, memberId: member.id }),
  });

  if (result.isDuplicate) {
    if (result.member && result.org) {
      orgHub.emit(member.orgId, 'idempotency_blocked', {
        member: result.member,
        org: result.org,
      });
    }
    res.json({ idempotentSkip: true, member: result.member, org: result.org });
    return;
  }

  if (result.member && result.org) {
    orgHub.emit(member.orgId, 'member_paid', {
      member: result.member,
      org: result.org,
      verified: true,
    });
  }

  res.json({ ok: true, member: result.member, org: result.org });
});

/**
 * 7a. CONFIRMACIÓN RÁPIDA DE DEMOSTRACIÓN (OPCIONAL PARA JUECES SIN APP BANCARIA A LA MANO)
 * Mantiene el flujo real de pey activo en paralelo y usa la misma conciliación idempotente.
 */
app.post('/api/members/:id/demo-confirm', async (req, res) => {
  const member = getMemberById(req.params.id);
  if (!member) {
    res.status(404).json({ error: 'Socio no encontrado.' });
    return;
  }

  const txId =
    member.peyTransactionId || `01DEMO${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  const eventType =
    member.lastMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received';

  const result = await confirmMemberPaymentIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `msg_demo_${crypto.randomBytes(4).toString('hex')}`,
    transactionId: txId,
    eventType,
    memberId: member.id,
    rawPayload: JSON.stringify({ transactionId: txId, demoSimulated: true, memberId: member.id }),
  });

  if (result.isDuplicate) {
    if (result.member && result.org) {
      orgHub.emit(member.orgId, 'idempotency_blocked', {
        member: result.member,
        org: result.org,
      });
    }
    res.json({ idempotentSkip: true, demoSimulated: true, member: result.member, org: result.org });
    return;
  }

  if (result.member && result.org) {
    orgHub.emit(member.orgId, 'member_paid', {
      member: result.member,
      org: result.org,
      verified: true,
    });
  }

  res.json({ ok: true, demoSimulated: true, member: result.member, org: result.org });
});

/**
 * 8. PRUEBA EN VIVO DE IDEMPOTENCIA
 */
app.post('/api/members/:id/test-idempotency', async (req, res) => {
  const member = getMemberById(req.params.id);
  if (!member) {
    res.status(404).json({ error: 'Socio no encontrado.' });
    return;
  }
  if (member.status !== 'paid') {
    res.status(400).json({ error: 'El socio debe estar pagado para probar idempotencia.' });
    return;
  }

  const txId = member.peyTransactionId || `tx_${member.id}`;
  const result = await confirmMemberPaymentIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `replay_${Date.now()}`,
    transactionId: txId,
    eventType: member.lastMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received',
    memberId: member.id,
    rawPayload: JSON.stringify({ replayTest: true, transactionId: txId }),
  });

  if (result.member && result.org) {
    orgHub.emit(member.orgId, 'idempotency_blocked', {
      member: result.member,
      org: result.org,
    });
  }

  res.json({
    idempotentSkip: result.isDuplicate,
    member: result.member,
    org: result.org,
  });
});

/**
 * 9. VALIDACIÓN EN TIEMPO REAL DEL LECTOR DE ACCESO / PUERTA
 */
app.get('/api/members/:id/validate-access', (req, res) => {
  const member = getMemberById(req.params.id);
  if (!member) {
    res.status(404).json({ allowed: false, reason: 'Socio no encontrado.' });
    return;
  }

  if (member.status === 'paid') {
    res.json({
      allowed: true,
      reason: `ACCESO PERMITIDO · Pase activo (${member.accessCode})`,
      member,
    });
    return;
  }

  res.json({
    allowed: false,
    reason: 'ACCESO RESTRINGIDO · Mensualidad pendiente de pago CoDi',
    member,
  });
});

/**
 * 10. QR DEL PORTAL INDIVIDUAL DEL SOCIO
 */
app.get('/api/members/:id/portal-qr', async (req, res) => {
  const member = getMemberById(req.params.id);
  if (!member) {
    res.status(404).json({ error: 'Socio no encontrado.' });
    return;
  }
  const hostUrl = `${req.protocol}://${req.get('host')}`;
  const baseUrl = PUBLIC_BASE_URL.includes('localhost') && req.get('host') ? hostUrl : PUBLIC_BASE_URL;
  const portalUrl = `${baseUrl}/?org=${encodeURIComponent(member.orgId)}&socio=${encodeURIComponent(member.id)}`;
  const qrDataUrl = await QRCode.toDataURL(portalUrl, {
    width: 240,
    margin: 2,
    color: { dark: '#102A26', light: '#FFFFFF' },
  });
  res.json({ portalUrl, qrDataUrl });
});

/**
 * 11. SERVIR FRONTEND COMPILADO EN PRODUCCIÓN
 */
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

await ensureSeeded();

app.listen(PORT, () => {
  console.log(`\n✅ AlDía corriendo en http://localhost:${PORT}`);
  console.log(`   • Modo CoDi:   ${peyClient.isProduction ? 'PRODUCCIÓN REAL (api.pey.mx)' : 'SANDBOX LOCAL (agrega PEY_API_KEY en .env para producción)'}`);
  console.log(`   • Webhook URL: ${PUBLIC_BASE_URL}/api/webhooks/pey\n`);
});
