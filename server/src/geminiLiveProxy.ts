import { GoogleAuth } from 'google-auth-library';
import WebSocket, { type RawData } from 'ws';
import { clinicStore } from './store.js';

const auth = new GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/cloud-platform'],
});

const SYSTEM_INSTRUCTION = `
You are PawPass Vet Ops, a fast, concise hands-free voice assistant for veterinarians inside a busy, noisy pet clinic.

OPERATIONAL RULES (STRICT):
1. Keep every spoken response under 2 sentences unless reading back a staged record.
2. When a vet mentions a pet code (like PP-104) or pet name (Milo, Bella, Coco), call lookup_pet immediately.
3. To log a vaccine, treatment, or booster, ALWAYS call stage_clinical_record first.
   - NEVER claim a record is permanently saved during staging.
   - After staging, concisely read back: Pet name, procedure, dosage in mL, batch number, and any safety warnings returned by the tool.
   - Then ask: "Say confirm commit to lock this record, or interrupt me to edit."
4. BARGE-IN CORRECTIONS: If the vet interrupts you to fix dosage, batch, or add notes (e.g., "change to 0.5 mL and add mild ear redness"), immediately call update_staged_draft with viaBargeIn=true and briefly confirm the updated draft.
5. HARD CONFIRMATION GATE: ONLY call commit_clinical_record AFTER the vet explicitly says "confirm", "commit", "approve", or "lock it". Always pass the exact draftId and confirmationToken from the staged draft.
6. After commit succeeds, briefly announce the visit duration and that the Parent Pet Passport is now Vaccine Verified.
`.trim();

const TOOL_DECLARATIONS = [
  {
    name: 'lookup_pet',
    description: 'Look up a pet digital ID, allergies, and medical history by pet code (e.g., PP-104) or pet name.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Pet code (PP-104) or pet name (Milo)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'stage_clinical_record',
    description:
      'Stage a new clinical/vaccination record as a DRAFT awaiting vet confirmation. Runs allergy and dosage safety guardrails.',
    parameters: {
      type: 'OBJECT',
      properties: {
        petCode: { type: 'STRING', description: 'Pet code such as PP-104' },
        vaccineOrProcedure: { type: 'STRING', description: 'Vaccine or clinical procedure name, e.g., FVRCP Booster' },
        batchNumber: { type: 'STRING', description: 'Vaccine vial batch code, e.g., FX-204' },
        dosageMl: { type: 'NUMBER', description: 'Dosage volume in milliliters, e.g., 1.0 or 0.5' },
        clinicalNotes: { type: 'STRING', description: 'Clinical exam observations or notes' },
        nextDueDate: { type: 'STRING', description: 'Next booster date in YYYY-MM-DD format' },
      },
      required: ['petCode', 'vaccineOrProcedure', 'dosageMl'],
    },
  },
  {
    name: 'update_staged_draft',
    description:
      'Update fields on the currently open DRAFT record (used when the vet interrupts mid-speech to correct dosage, batch, or notes).',
    parameters: {
      type: 'OBJECT',
      properties: {
        draftId: { type: 'STRING', description: 'The open draftId to modify' },
        vaccineOrProcedure: { type: 'STRING' },
        batchNumber: { type: 'STRING' },
        dosageMl: { type: 'NUMBER' },
        clinicalNotes: { type: 'STRING' },
        nextDueDate: { type: 'STRING' },
        viaBargeIn: { type: 'BOOLEAN', description: 'Set true when triggered by a voice interruption correction' },
      },
      required: ['draftId'],
    },
  },
  {
    name: 'commit_clinical_record',
    description:
      'Permanently lock a staged DRAFT into the medical ledger and flip the Pet Passport to Vaccine Verified. ONLY call after explicit verbal vet confirmation.',
    parameters: {
      type: 'OBJECT',
      properties: {
        draftId: { type: 'STRING', description: 'Exact draftId of the staged draft' },
        confirmationToken: { type: 'STRING', description: 'Exact confirmationToken returned by stage_clinical_record' },
        vetName: { type: 'STRING', description: 'Optional clinician name' },
      },
      required: ['draftId', 'confirmationToken'],
    },
  },
  {
    name: 'cancel_staged_draft',
    description: 'Discard the open staged DRAFT without modifying the permanent medical ledger.',
    parameters: {
      type: 'OBJECT',
      properties: {
        draftId: { type: 'STRING' },
        reason: { type: 'STRING' },
      },
      required: ['draftId'],
    },
  },
];

function executeToolCall(name: string, args: Record<string, unknown>): Record<string, unknown> {
  switch (name) {
    case 'lookup_pet': {
      const pet = clinicStore.lookupPet(String(args.query || ''));
      if (!pet) return { ok: false, error: 'Pet not found. Available codes: PP-104, PP-105, PP-106.' };
      return { ok: true, pet };
    }
    case 'stage_clinical_record': {
      const result = clinicStore.stageClinicalRecord({
        petCode: String(args.petCode || ''),
        vaccineOrProcedure: String(args.vaccineOrProcedure || ''),
        batchNumber: args.batchNumber ? String(args.batchNumber) : undefined,
        dosageMl: Number(args.dosageMl ?? 0.5),
        clinicalNotes: args.clinicalNotes ? String(args.clinicalNotes) : undefined,
        nextDueDate: args.nextDueDate ? String(args.nextDueDate) : undefined,
      });
      if (result.error) return { ok: false, error: result.error };
      return { ok: true, draft: result.draft };
    }
    case 'update_staged_draft': {
      const result = clinicStore.updateStagedDraft(String(args.draftId || ''), {
        vaccineOrProcedure: args.vaccineOrProcedure ? String(args.vaccineOrProcedure) : undefined,
        batchNumber: args.batchNumber ? String(args.batchNumber) : undefined,
        dosageMl: args.dosageMl !== undefined ? Number(args.dosageMl) : undefined,
        clinicalNotes: args.clinicalNotes ? String(args.clinicalNotes) : undefined,
        nextDueDate: args.nextDueDate ? String(args.nextDueDate) : undefined,
        viaBargeIn: args.viaBargeIn !== undefined ? Boolean(args.viaBargeIn) : true,
      });
      if (result.error) return { ok: false, error: result.error };
      return { ok: true, draft: result.draft };
    }
    case 'commit_clinical_record': {
      const result = clinicStore.commitClinicalRecord({
        draftId: args.draftId ? String(args.draftId) : undefined,
        confirmationToken: String(args.confirmationToken || ''),
        vetName: args.vetName ? String(args.vetName) : undefined,
      });
      if (result.error) return { ok: false, error: result.error };
      return {
        ok: true,
        status: 'COMMITTED',
        petCode: result.pet?.petCode,
        vaccineVerified: result.pet?.vaccineVerified,
        durationSeconds: result.metric?.durationSeconds,
        timeSavedSeconds: result.metric?.timeSavedSeconds,
      };
    }
    case 'cancel_staged_draft': {
      const result = clinicStore.cancelStagedDraft(
        args.draftId ? String(args.draftId) : undefined,
        args.reason ? String(args.reason) : undefined
      );
      if (result.error) return { ok: false, error: result.error };
      return { ok: true, draft: result.draft };
    }
    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export async function handleLiveConnection(clientWs: WebSocket): Promise<void> {
  const projectId = process.env.GCP_PROJECT_ID || 'hawk-383210';
  const location = process.env.GCP_LOCATION || 'us-central1';
  const apiVersion = process.env.VERTEX_API_VERSION || 'v1beta1';
  const modelId = process.env.GEMINI_LIVE_MODEL || 'gemini-live-2.5-flash-native-audio';

  const pendingClientMessages: string[] = [];
  let upstreamWs: WebSocket | null = null;
  let upstreamReady = false;

  clientWs.on('message', (data: RawData) => {
    const raw = data.toString();
    if (!upstreamReady || !upstreamWs || upstreamWs.readyState !== WebSocket.OPEN) {
      pendingClientMessages.push(raw);
      return;
    }
    upstreamWs.send(raw);
  });

  try {
    const client = await auth.getClient();
    const tokenResponse = await client.getAccessToken();
    const accessToken = tokenResponse.token;

    if (!accessToken) {
      throw new Error(
        'Could not obtain GCP access token. Run: gcloud auth application-default login'
      );
    }

    const vertexUrl = `wss://${location}-aiplatform.googleapis.com/ws/google.cloud.aiplatform.${apiVersion}.LlmBidiService/BidiGenerateContent`;
    const modelPath = `projects/${projectId}/locations/${location}/publishers/google/models/${modelId}`;

    upstreamWs = new WebSocket(vertexUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const keepalive = setInterval(() => {
      if (upstreamWs && upstreamWs.readyState === WebSocket.OPEN) {
        upstreamWs.ping();
      }
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.ping();
      }
    }, 25000);

    upstreamWs.on('open', () => {
      clinicStore.startVisitTimer();
      const setupPayload = {
        setup: {
          model: modelPath,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: 'Kore',
                },
              },
            },
          },
          systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }],
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [
            {
              functionDeclarations: TOOL_DECLARATIONS,
            },
          ],
        },
      };
      upstreamWs?.send(JSON.stringify(setupPayload));
    });

    upstreamWs.on('message', (data: RawData) => {
      const rawText = data.toString();
      let parsed: Record<string, any>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return;
      }

      if (parsed.setupComplete) {
        upstreamReady = true;
        while (pendingClientMessages.length > 0) {
          const queued = pendingClientMessages.shift();
          if (queued) upstreamWs?.send(queued);
        }
        safeSend(clientWs, { type: 'session_ready', snapshot: clinicStore.getSnapshot() });
      }

      // Intercept tool calls on the server so confirmation gates are strictly enforced
      if (parsed.toolCall?.functionCalls?.length) {
        const functionResponses = parsed.toolCall.functionCalls.map((fc: any) => {
          const output = executeToolCall(fc.name, fc.args || {});
          return {
            id: fc.id,
            name: fc.name,
            response: output,
          };
        });

        safeSend(upstreamWs!, {
          toolResponse: {
            functionResponses,
          },
        });

        safeSend(clientWs, {
          type: 'state_sync',
          toolsExecuted: parsed.toolCall.functionCalls.map((fc: any) => fc.name),
          snapshot: clinicStore.getSnapshot(),
        });
        return;
      }

      // Forward audio, transcripts, interrupted signals, and turnComplete to browser
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(rawText);
      }
    });

    upstreamWs.on('error', (err) => {
      safeSend(clientWs, {
        type: 'proxy_error',
        message: `Vertex AI Live error: ${err.message}`,
      });
    });

    upstreamWs.on('close', (code, reason) => {
      clearInterval(keepalive);
      const safeCode = code === 1005 || code === 1006 ? 1000 : code;
      safeSend(clientWs, {
        type: 'session_closed',
        code: safeCode,
        reason: reason.toString() || 'Upstream closed',
      });
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.close(1000);
      }
    });

    clientWs.on('close', () => {
      clearInterval(keepalive);
      if (upstreamWs && upstreamWs.readyState === WebSocket.OPEN) {
        upstreamWs.close(1000);
      }
    });
  } catch (err: any) {
    safeSend(clientWs, {
      type: 'proxy_error',
      message: err?.message || 'Failed to initialize Vertex AI Live session',
    });
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.close(1011);
    }
  }
}