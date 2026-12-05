import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { handleLiveConnection } from './geminiLiveProxy.js';
import { clinicStore } from './store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Health & config verification
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'pawpass-vet-ops',
    gcpProjectId: process.env.GCP_PROJECT_ID || 'hawk-383210',
    location: process.env.GCP_LOCATION || 'us-central1',
    model: process.env.GEMINI_LIVE_MODEL || 'gemini-live-2.5-flash-native-audio',
  });
});

// Full dashboard snapshot
app.get('/api/state', (_req, res) => {
  res.json(clinicStore.getSnapshot());
});

// Start visit timer explicitly
app.post('/api/visit/start', (_req, res) => {
  const startedAt = clinicStore.startVisitTimer();
  res.json({ startedAt });
});

// Pet lookup
app.get('/api/pets/:petCode', (req, res) => {
  const pet = clinicStore.lookupPet(req.params.petCode);
  if (!pet) return res.status(404).json({ error: 'Pet not found' });
  res.json({ pet, auditLogs: clinicStore.getAuditLogs() });
});

// Stage clinical record (DRAFT only)
app.post('/api/clinical/stage', (req, res) => {
  const result = clinicStore.stageClinicalRecord(req.body);
  if (result.error) return res.status(400).json({ error: result.error });
  res.status(201).json({ draft: result.draft, snapshot: clinicStore.getSnapshot() });
});

// Patch open DRAFT (manual or barge-in edit)
app.patch('/api/clinical/stage/:draftId', (req, res) => {
  const result = clinicStore.updateStagedDraft(req.params.draftId, req.body);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({ draft: result.draft, snapshot: clinicStore.getSnapshot() });
});

// Hard confirmation gate commit
app.post('/api/clinical/commit', (req, res) => {
  const result = clinicStore.commitClinicalRecord(req.body);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({
    draft: result.draft,
    pet: result.pet,
    metric: result.metric,
    snapshot: clinicStore.getSnapshot(),
  });
});

// Cancel open DRAFT
app.post('/api/clinical/cancel/:draftId', (req, res) => {
  const result = clinicStore.cancelStagedDraft(req.params.draftId, req.body?.reason);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({ draft: result.draft, snapshot: clinicStore.getSnapshot() });
});

// Vaccine-gated nearby matches for Parent Pet Passport
app.get('/api/matches/:petCode', (req, res) => {
  const result = clinicStore.getNearbyMatches(req.params.petCode);
  if ('error' in result) return res.status(404).json(result);
  res.json(result);
});

// Reset seeded state between demo takes
app.post('/api/demo/reset', (_req, res) => {
  clinicStore.seed();
  res.json({ ok: true, snapshot: clinicStore.getSnapshot() });
});

// Serve built React frontend in production (Cloud Run)
const clientDist = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
  res.sendFile(path.join(clientDist, 'index.html'), (err) => {
    if (err) res.status(200).send('PawPass Vet Ops API running. Build client to serve UI.');
  });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/live' });

wss.on('connection', (ws) => {
  void handleLiveConnection(ws);
});

const PORT = Number(process.env.PORT || 8080);
server.listen(PORT, () => {
  console.log(`PawPass Vet Ops server listening on http://localhost:${PORT}`);
});