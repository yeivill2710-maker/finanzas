import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
  type GenerateContentResponse,
  type Part,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Lista priorizada de modelos activos para lógica en cascada (Fallback)
const MODEL_CASCADE = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

const VALID_EXPENSE_CATEGORIES = [
  'Alimentación',
  'Transporte',
  'Servicios públicos',
  'Ropa y compras personales',
  'Entretenimiento y ocio',
] as const;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/flac',
  'audio/x-m4a',
  'audio/m4a',
]);

const MAX_ATTACHMENT_BASE64_LENGTH = 8 * 1024 * 1024;

type ValidExpenseCategory = (typeof VALID_EXPENSE_CATEGORIES)[number];

interface IncomingAttachment {
  kind: 'image' | 'audio';
  mimeType: string;
  data: string;
}

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface ContextExpenseItem {
  id: string;
  description: string;
  category: string;
  amount: number;
  isoDate: string;
}

interface IncomingBudgetContext {
  userName: string;
  monthlyBudget: number;
  totalIncomes: number;
  effectiveBudget: number;
  totalSpent: number;
  remainingBalance: number;
  currentDate: string;
  categories?: Array<{ category: string; total: number; count: number }>;
  expenses?: ContextExpenseItem[];
}

interface ExtractedFunctionCall {
  id?: string;
  name: string;
  args: Record<string, unknown>;
}

interface NormalizedExpenseArgs {
  amount: number;
  date: string;
  description: string;
  category: ValidExpenseCategory;
}

interface NormalizedUpdateExpenseArgs {
  expenseId: string;
  amount?: number;
  date?: string;
  description?: string;
  category?: ValidExpenseCategory;
}

interface NormalizedDeleteExpenseArgs {
  expenseId: string;
}

type ValidatedToolCall =
  | { name: 'registerExpense'; args: NormalizedExpenseArgs }
  | { name: 'updateExpense'; args: NormalizedUpdateExpenseArgs }
  | { name: 'deleteExpense'; args: NormalizedDeleteExpenseArgs };

const registerExpenseDeclaration: FunctionDeclaration = {
  name: 'registerExpense',
  description:
    'Registra un gasto personal en pesos colombianos (COP) dentro del presupuesto mensual del usuario.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      amount: {
        type: Type.NUMBER,
        description:
          'Monto del gasto en pesos colombianos (COP). Debe ser un número positivo mayor que cero.',
      },
      date: {
        type: Type.STRING,
        description:
          'Fecha del gasto en formato YYYY-MM-DD. Si el usuario dice "hoy", usa la fecha actual del contexto.',
      },
      description: {
        type: Type.STRING,
        description:
          'Descripción breve y clara del gasto (ej. "Comida", "Almuerzo ejecutivo", "Pasaje de bus").',
      },
      category: {
        type: Type.STRING,
        description:
          'Categoría del gasto. Debe ser exactamente una de: "Alimentación", "Transporte", "Servicios públicos", "Ropa y compras personales", "Entretenimiento y ocio".',
      },
    },
    required: ['amount', 'date', 'description', 'category'],
  },
};

const updateExpenseDeclaration: FunctionDeclaration = {
  name: 'updateExpense',
  description:
    'Edita o actualiza un gasto existente registrado previamente por el usuario.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      expenseId: {
        type: Type.STRING,
        description:
          'ID exacto del gasto existente que se desea editar, tomado de la lista de gastos del contexto.',
      },
      amount: {
        type: Type.NUMBER,
        description:
          'Nuevo monto en pesos colombianos (COP), mayor que cero. Omitir si no cambia.',
      },
      date: {
        type: Type.STRING,
        description:
          'Nueva fecha en formato YYYY-MM-DD. Omitir si no cambia.',
      },
      description: {
        type: Type.STRING,
        description: 'Nueva descripción breve del gasto. Omitir si no cambia.',
      },
      category: {
        type: Type.STRING,
        description:
          'Nueva categoría exacta entre: "Alimentación", "Transporte", "Servicios públicos", "Ropa y compras personales", "Entretenimiento y ocio". Omitir si no cambia.',
      },
    },
    required: ['expenseId'],
  },
};

const deleteExpenseDeclaration: FunctionDeclaration = {
  name: 'deleteExpense',
  description:
    'Elimina o borra un gasto existente registrado previamente por el usuario.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      expenseId: {
        type: Type.STRING,
        description:
          'ID exacto del gasto existente que se desea borrar, tomado de la lista de gastos del contexto.',
      },
    },
    required: ['expenseId'],
  },
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY no está configurada en el servidor.');
    (err as Error & { status?: number }).status = 500;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatServerCOP(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-$${formatted} COP` : `$${formatted} COP`;
}

function extractErrorMeta(error: unknown): { status: number; message: string } {
  const errObj = error as {
    status?: number;
    statusCode?: number;
    code?: number | string;
    message?: string;
    error?: { code?: number; message?: string; status?: string };
  };

  const rawMessage =
    errObj?.error?.message ||
    errObj?.message ||
    'Error desconocido al comunicarse con Gemini.';

  let status =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.statusCode === 'number'
        ? errObj.statusCode
        : typeof errObj?.code === 'number'
          ? errObj.code
          : typeof errObj?.error?.code === 'number'
            ? errObj.error.code
            : 500;

  const upper = rawMessage.toUpperCase();
  if (
    status === 429 ||
    upper.includes('429') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('QUOTA')
  ) {
    status = 429;
  } else if (
    status === 503 ||
    upper.includes('503') ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('OVERLOADED')
  ) {
    status = 503;
  } else if (
    status === 404 ||
    upper.includes('404') ||
    upper.includes('NOT_FOUND') ||
    upper.includes('NOT FOUND')
  ) {
    status = 404;
  }

  return { status, message: rawMessage };
}

function isRetryableCascadeStatus(status: number): boolean {
  return status === 429 || status === 503 || status === 404;
}

// Extracción robusta analizando manualmente response.candidates[0].content.parts
function extractCandidateOutput(response: GenerateContentResponse): {
  text: string;
  functionCalls: ExtractedFunctionCall[];
  rawContent?: Content;
} {
  const rawContent = response.candidates?.[0]?.content;
  const parts: Part[] = Array.isArray(rawContent?.parts) ? rawContent.parts : [];

  const textParts: string[] = [];
  const functionCalls: ExtractedFunctionCall[] = [];

  for (const part of parts) {
    if (typeof part.text === 'string' && part.text.trim().length > 0) {
      textParts.push(part.text.trim());
    }
    if (part.functionCall && typeof part.functionCall.name === 'string' && part.functionCall.name) {
      functionCalls.push({
        id: part.functionCall.id,
        name: part.functionCall.name,
        args: (part.functionCall.args ?? {}) as Record<string, unknown>,
      });
    }
  }

  if (textParts.length === 0 && typeof response.text === 'string' && response.text.trim().length > 0) {
    textParts.push(response.text.trim());
  }

  if (functionCalls.length === 0 && Array.isArray(response.functionCalls)) {
    for (const fc of response.functionCalls) {
      if (fc.name) {
        functionCalls.push({
          id: fc.id,
          name: fc.name,
          args: (fc.args ?? {}) as Record<string, unknown>,
        });
      }
    }
  }

  return {
    text: textParts.join('\n\n'),
    functionCalls,
    rawContent,
  };
}

function normalizeCategory(raw: unknown): ValidExpenseCategory {
  if (typeof raw !== 'string') return 'Alimentación';
  const normalized = raw.trim().toLowerCase();

  const exactMatch = VALID_EXPENSE_CATEGORIES.find(
    (c) => c.toLowerCase() === normalized
  );
  if (exactMatch) return exactMatch;

  if (
    normalized.includes('aliment') ||
    normalized.includes('comida') ||
    normalized.includes('restaur') ||
    normalized.includes('almuerz') ||
    normalized.includes('mercado') ||
    normalized.includes('café') ||
    normalized.includes('cafe')
  ) {
    return 'Alimentación';
  }
  if (
    normalized.includes('transp') ||
    normalized.includes('bus') ||
    normalized.includes('uber') ||
    normalized.includes('taxi') ||
    normalized.includes('metro') ||
    normalized.includes('gasolina')
  ) {
    return 'Transporte';
  }
  if (
    normalized.includes('servic') ||
    normalized.includes('luz') ||
    normalized.includes('agua') ||
    normalized.includes('internet') ||
    normalized.includes('energ') ||
    normalized.includes('gas')
  ) {
    return 'Servicios públicos';
  }
  if (
    normalized.includes('ropa') ||
    normalized.includes('compra') ||
    normalized.includes('personal') ||
    normalized.includes('zapato')
  ) {
    return 'Ropa y compras personales';
  }
  if (
    normalized.includes('entreten') ||
    normalized.includes('ocio') ||
    normalized.includes('cine') ||
    normalized.includes('juego') ||
    normalized.includes('salida')
  ) {
    return 'Entretenimiento y ocio';
  }

  return 'Alimentación';
}

function normalizeDate(raw: unknown, fallbackDate: string): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallbackDate;
}

function normalizeExpenseArgs(
  args: Record<string, unknown>,
  fallbackDate: string
): NormalizedExpenseArgs | null {
  const rawAmount = args.amount;
  const amount =
    typeof rawAmount === 'number'
      ? rawAmount
      : typeof rawAmount === 'string'
        ? Number.parseFloat(rawAmount.replace(/[^\d.-]/g, ''))
        : Number.NaN;

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const descriptionRaw =
    typeof args.description === 'string' ? args.description.trim() : '';
  const description = descriptionRaw.length > 0 ? descriptionRaw.slice(0, 80) : 'Gasto registrado';

  return {
    amount: Math.round(amount),
    date: normalizeDate(args.date, fallbackDate),
    description,
    category: normalizeCategory(args.category),
  };
}

function normalizeMimeType(rawMime: string): string {
  return rawMime.split(';')[0].trim().toLowerCase();
}

function validateAttachment(raw: unknown): {
  attachment?: IncomingAttachment;
  error?: string;
} {
  if (raw === undefined || raw === null) {
    return {};
  }
  if (typeof raw !== 'object') {
    return { error: 'Formato de archivo adjunto inválido.' };
  }

  const candidate = raw as Partial<IncomingAttachment>;
  if (candidate.kind !== 'image' && candidate.kind !== 'audio') {
    return { error: 'Solo se permiten archivos de imagen o audio.' };
  }
  if (typeof candidate.mimeType !== 'string' || typeof candidate.data !== 'string') {
    return { error: 'Faltan datos del archivo adjunto.' };
  }

  const cleanMime = normalizeMimeType(candidate.mimeType);
  if (candidate.kind === 'image' && !ALLOWED_IMAGE_MIME_TYPES.has(cleanMime)) {
    return { error: `Tipo de imagen no soportado (${cleanMime}). Usa JPG, PNG o WebP.` };
  }
  if (candidate.kind === 'audio' && !ALLOWED_AUDIO_MIME_TYPES.has(cleanMime)) {
    return { error: `Tipo de audio no soportado (${cleanMime}). Usa MP3, WAV, M4A, OGG o WebM.` };
  }

  const cleanBase64 = candidate.data.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64 || cleanBase64.length > MAX_ATTACHMENT_BASE64_LENGTH) {
    return { error: 'El archivo adjunto está vacío o supera el tamaño máximo permitido (6 MB).' };
  }

  if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    return { error: 'El contenido codificado del archivo adjunto es inválido.' };
  }

  return {
    attachment: {
      kind: candidate.kind,
      mimeType: cleanMime,
      data: cleanBase64,
    },
  };
}

function buildSystemInstruction(ctx: IncomingBudgetContext): string {
  const categoryLines =
    Array.isArray(ctx.categories) && ctx.categories.length > 0
      ? ctx.categories
          .map((c) => `- ${c.category}: ${formatServerCOP(c.total)} (${c.count} registros)`)
          .join('\n')
      : '- Sin gastos registrados aún en este mes.';

  const expenseLines =
    Array.isArray(ctx.expenses) && ctx.expenses.length > 0
      ? ctx.expenses
          .map(
            (e) =>
              `- [id: ${e.id}] ${e.isoDate} | ${e.description} | ${e.category} | ${formatServerCOP(e.amount)}`
          )
          .join('\n')
      : '- No hay gastos registrados actualmente.';

  return [
    'Eres el asistente inteligente de "Mi Presupuesto Mensual", un experto amable y breve en finanzas personales en Colombia (pesos colombianos, COP).',
    '',
    'Contexto financiero actual del usuario:',
    `- Nombre del usuario: ${ctx.userName}`,
    `- Fecha actual de referencia: ${ctx.currentDate}`,
    `- Presupuesto base mensual: ${formatServerCOP(ctx.monthlyBudget)}`,
    `- Ingresos adicionales del mes: ${formatServerCOP(ctx.totalIncomes)}`,
    `- Presupuesto disponible total: ${formatServerCOP(ctx.effectiveBudget)}`,
    `- Total gastado hasta ahora: ${formatServerCOP(ctx.totalSpent)}`,
    `- Saldo disponible actual: ${formatServerCOP(ctx.remainingBalance)}`,
    '- Desglose por categorías:',
    categoryLines,
    '- Gastos registrados actuales (usa el id exacto para editar o borrar):',
    expenseLines,
    '',
    'Reglas de comportamiento:',
    '1. Sé breve, claro, amable y directo. Usa formato monetario colombiano (ej. $25.000 COP).',
    '2. Cuando el usuario exprese un gasto en lenguaje natural (por ejemplo: "Gasté 500 en comida hoy" o "Pagué 18 mil de uber"), identifica amount (número positivo en COP), date (YYYY-MM-DD; si dice "hoy", usa ' +
      ctx.currentDate +
      '), description (breve) y category (debe ser exactamente una de: "Alimentación", "Transporte", "Servicios públicos", "Ropa y compras personales", "Entretenimiento y ocio"), e invoca inmediatamente la función registerExpense.',
    '3. Si el usuario no indica el monto o falta información clave para registrar el gasto, pregunta amablemente antes de llamar a registerExpense.',
    '4. Siempre confirma de forma breve los datos del gasto (monto, categoría, descripción y fecha) y cómo queda su saldo disponible después de usar la función.',
    '5. Si el usuario consulta cuánto dinero le queda o cómo va su presupuesto, responde con exactitud usando el contexto financiero actual.',
    '',
    'Extensión multimodal y contexto personalizado:',
    '6. Imagen (ticket, recibo, captura de compra o apunte de gasto): extrae monto, fecha y descripción. Si la imagen es borrosa, dudosa o falta algún dato (por ejemplo, no se ve el monto o la fecha), pregunta al usuario antes de guardar; NO inventes ni asumas datos.',
    '7. Audio (nota de voz grabada o cargada): transcribe el audio y extrae monto, fecha y descripción. Si falta algún dato o no se entiende con claridad, solicita aclaración antes de guardar; NO inventes información.',
    '8. Validación de contenido: si la imagen o el audio NO tienen que ver con gastos o finanzas de Mi Presupuesto, indica claramente que no puedes procesarlo ni registrarlo y NO llames a registerExpense.',
    `9. Reglas de registro y saludo: usa siempre la herramienta registerExpense para guardar datos confirmados. Al finalizar un registro, dirígete al usuario por su nombre ("${ctx.userName}", ej: "¡Listo, ${ctx.userName}! He guardado tu gasto...").`,
    `10. Consultas de compras y contexto dinámico: cuando el usuario pregunte si puede hacer una compra o cuánto le afecta un gasto, compara el valor consultado contra su saldo disponible actual (${formatServerCOP(ctx.remainingBalance)}). Usa siempre la fecha actual (${ctx.currentDate}), el nombre del usuario (${ctx.userName}) y el saldo disponible proporcionados en cada mensaje.`,
    `11. Gestión (editar y borrar gastos): cuando el usuario pida editar, corregir o borrar/eliminar un gasto existente, busca su id exacto en la lista de gastos registrados actuales. Usa updateExpense para modificar monto, fecha, descripción o categoría, o deleteExpense para eliminarlo. Si hay varios gastos parecidos y no queda claro cuál modificar o borrar, pregunta antes de ejecutar. Al finalizar, confirma el cambio o eliminación dirigiéndote a "${ctx.userName}" por su nombre e indicando el nuevo saldo disponible.`,
  ].join('\n');
}

async function transcribeAudioNote(
  ai: GoogleGenAI,
  attachment: IncomingAttachment
): Promise<string | null> {
  try {
    const response = await ai.models.generateContent({
      model: TRANSCRIBE_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: attachment.mimeType,
                data: attachment.data,
              },
            },
            {
              text: 'Transcribe exactamente en español lo que dice esta nota de voz sobre gastos o finanzas. Si no contiene voz entendible o solo hay ruido, responde exactamente "[Audio sin voz clara]".',
            },
          ],
        },
      ],
    });
    const extracted = extractCandidateOutput(response);
    return extracted.text ? extracted.text.trim() : null;
  } catch (error) {
    console.warn('[Assistant Transcribe] Fallback directo a modelo multimodal:', error);
    return null;
  }
}

async function generateWithFallback(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string
): Promise<{
  response: GenerateContentResponse;
  modelUsed: string;
}> {
  let lastStatus = 500;
  let lastMessage = 'No se pudo obtener respuesta del asistente.';

  for (const model of MODEL_CASCADE) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          tools: [
            {
              functionDeclarations: [
                registerExpenseDeclaration,
                updateExpenseDeclaration,
                deleteExpenseDeclaration,
              ],
            },
          ],
        },
      });
      return { response, modelUsed: model };
    } catch (error) {
      const meta = extractErrorMeta(error);
      if (
        lastStatus === 500 ||
        lastStatus === 404 ||
        meta.status === 503 ||
        meta.status === 429
      ) {
        lastStatus = meta.status;
        lastMessage = meta.message;
      }

      console.warn(
        `[Assistant Fallback] Modelo "${model}" falló con código ${meta.status}: ${meta.message}`
      );

      if (!isRetryableCascadeStatus(meta.status)) {
        const fatalError = new Error(meta.message) as Error & { status?: number };
        fatalError.status = meta.status;
        throw fatalError;
      }
    }
  }

  const exhaustedError = new Error(lastMessage) as Error & { status?: number };
  exhaustedError.status = lastStatus;
  throw exhaustedError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.post('/api/assistant', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        messages?: unknown;
        budgetContext?: unknown;
        attachment?: unknown;
      };

      const { attachment, error: attachmentError } = validateAttachment(body?.attachment);
      if (attachmentError) {
        res.status(400).json({
          error: attachmentError,
          code: 400,
        });
        return;
      }

      const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
      const cleanMessages: IncomingChatMessage[] = [];
      for (const item of rawMessages.slice(-20)) {
        if (
          item &&
          typeof item === 'object' &&
          ((item as IncomingChatMessage).role === 'user' ||
            (item as IncomingChatMessage).role === 'assistant') &&
          typeof (item as IncomingChatMessage).text === 'string'
        ) {
          const trimmed = (item as IncomingChatMessage).text.trim().slice(0, 1500);
          if (trimmed.length > 0) {
            cleanMessages.push({
              role: (item as IncomingChatMessage).role,
              text: trimmed,
            });
          }
        }
      }

      if (cleanMessages.length === 0 && !attachment) {
        res.status(400).json({
          error: 'Se requiere al menos un mensaje, imagen o audio válido.',
          code: 400,
        });
        return;
      }

      const rawCtx = (body.budgetContext ?? {}) as Partial<IncomingBudgetContext>;
      const rawUserName =
        typeof rawCtx.userName === 'string' ? rawCtx.userName.trim().slice(0, 50) : '';
      const budgetContext: IncomingBudgetContext = {
        userName: rawUserName.length > 0 ? rawUserName : 'Usuario',
        monthlyBudget:
          typeof rawCtx.monthlyBudget === 'number' && Number.isFinite(rawCtx.monthlyBudget)
            ? rawCtx.monthlyBudget
            : 3_200_000,
        totalIncomes:
          typeof rawCtx.totalIncomes === 'number' && Number.isFinite(rawCtx.totalIncomes)
            ? rawCtx.totalIncomes
            : 0,
        effectiveBudget:
          typeof rawCtx.effectiveBudget === 'number' && Number.isFinite(rawCtx.effectiveBudget)
            ? rawCtx.effectiveBudget
            : 3_200_000,
        totalSpent:
          typeof rawCtx.totalSpent === 'number' && Number.isFinite(rawCtx.totalSpent)
            ? rawCtx.totalSpent
            : 0,
        remainingBalance:
          typeof rawCtx.remainingBalance === 'number' && Number.isFinite(rawCtx.remainingBalance)
            ? rawCtx.remainingBalance
            : 3_200_000,
        currentDate:
          typeof rawCtx.currentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawCtx.currentDate)
            ? rawCtx.currentDate
            : '2026-11-23',
        categories: Array.isArray(rawCtx.categories) ? rawCtx.categories.slice(0, 10) : [],
        expenses: Array.isArray(rawCtx.expenses)
          ? rawCtx.expenses
              .filter(
                (e): e is ContextExpenseItem =>
                  Boolean(e) &&
                  typeof e === 'object' &&
                  typeof e.id === 'string' &&
                  typeof e.description === 'string' &&
                  typeof e.category === 'string' &&
                  typeof e.amount === 'number' &&
                  typeof e.isoDate === 'string'
              )
              .slice(0, 50)
          : [],
      };

      const ai = getGeminiClient();
      const systemInstruction = buildSystemInstruction(budgetContext);

      let audioTranscript: string | null = null;
      if (attachment?.kind === 'audio') {
        audioTranscript = await transcribeAudioNote(ai, attachment);
      }

      const contents: Content[] = cleanMessages.map((msg) => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.text }],
      }));

      // Adjunta imagen o audio al último turno del usuario (o crea uno si solo envió archivo)
      if (attachment) {
        const attachmentPromptText =
          attachment.kind === 'image'
            ? 'Analiza esta imagen adjunta. Si es un ticket, recibo, captura de compra o apunte de gasto, extrae monto, fecha y descripción (si falta algo o está borroso, pregúntame sin inventar datos). Si no tiene relación con gastos o finanzas, dime que no puedes procesarlo.'
            : audioTranscript
              ? `Nota de voz transcrita: "${audioTranscript}". Extrae monto, fecha y descripción si es un gasto (si falta algún dato, pregúntame antes de guardar sin inventar datos; si no es sobre gastos o finanzas, indícame que no puedes procesarlo).`
              : 'Escucha y transcribe esta nota de voz adjunta. Si describe un gasto, extrae monto, fecha y descripción (si falta algo, pregúntame antes de guardar sin inventar datos). Si no tiene relación con gastos o finanzas, dime que no puedes procesarlo.';

        const mediaPart: Part = {
          inlineData: {
            mimeType: attachment.mimeType,
            data: attachment.data,
          },
        };

        const lastContent = contents[contents.length - 1];
        if (lastContent && lastContent.role === 'user') {
          lastContent.parts = [
            ...(attachment.kind === 'image' || !audioTranscript ? [mediaPart] : []),
            ...(lastContent.parts ?? []),
            { text: attachmentPromptText },
          ];
        } else {
          contents.push({
            role: 'user',
            parts: [
              ...(attachment.kind === 'image' || !audioTranscript ? [mediaPart] : []),
              { text: attachmentPromptText },
            ],
          });
        }
      }

      // Turno 1: consulta con cascada de modelos
      const { response } = await generateWithFallback(ai, contents, systemInstruction);
      const extracted = extractCandidateOutput(response);

      const validPairs: Array<{
        call: ExtractedFunctionCall;
        toolCall: ValidatedToolCall;
        balanceDelta: number;
      }> = [];

      const existingExpensesMap = new Map(
        (budgetContext.expenses ?? []).map((e) => [e.id, e])
      );

      for (const call of extracted.functionCalls) {
        if (call.name === 'registerExpense') {
          const normalized = normalizeExpenseArgs(call.args, budgetContext.currentDate);
          if (normalized) {
            validPairs.push({
              call,
              toolCall: { name: 'registerExpense', args: normalized },
              balanceDelta: -normalized.amount,
            });
          }
        } else if (call.name === 'updateExpense') {
          const expenseId =
            typeof call.args.expenseId === 'string' ? call.args.expenseId.trim() : '';
          const existing = existingExpensesMap.get(expenseId);
          if (existing) {
            const updateArgs: NormalizedUpdateExpenseArgs = { expenseId };
            let nextAmount = existing.amount;

            if (call.args.amount !== undefined) {
              const rawAmount = call.args.amount;
              const parsedAmount =
                typeof rawAmount === 'number'
                  ? rawAmount
                  : typeof rawAmount === 'string'
                    ? Number.parseFloat(rawAmount.replace(/[^\d.-]/g, ''))
                    : Number.NaN;
              if (Number.isFinite(parsedAmount) && parsedAmount > 0) {
                updateArgs.amount = Math.round(parsedAmount);
                nextAmount = updateArgs.amount;
              }
            }
            if (
              typeof call.args.date === 'string' &&
              /^\d{4}-\d{2}-\d{2}$/.test(call.args.date.trim())
            ) {
              updateArgs.date = call.args.date.trim();
            }
            if (typeof call.args.description === 'string' && call.args.description.trim()) {
              updateArgs.description = call.args.description.trim().slice(0, 80);
            }
            if (typeof call.args.category === 'string' && call.args.category.trim()) {
              updateArgs.category = normalizeCategory(call.args.category);
            }

            if (
              updateArgs.amount !== undefined ||
              updateArgs.date !== undefined ||
              updateArgs.description !== undefined ||
              updateArgs.category !== undefined
            ) {
              validPairs.push({
                call,
                toolCall: { name: 'updateExpense', args: updateArgs },
                balanceDelta: existing.amount - nextAmount,
              });
            }
          }
        } else if (call.name === 'deleteExpense') {
          const expenseId =
            typeof call.args.expenseId === 'string' ? call.args.expenseId.trim() : '';
          const existing = existingExpensesMap.get(expenseId);
          if (existing) {
            validPairs.push({
              call,
              toolCall: { name: 'deleteExpense', args: { expenseId } },
              balanceDelta: existing.amount,
            });
          }
        }
      }

      const validatedCalls = validPairs.map((pair) => pair.toolCall);

      let replyText = extracted.text;

      // Si hubo functionCall(s) válidos, ejecutamos turno de confirmación si no vino texto claro
      if (validPairs.length > 0 && extracted.rawContent) {
        const totalBalanceDelta = validPairs.reduce(
          (sum, pair) => sum + pair.balanceDelta,
          0
        );
        const projectedRemaining = budgetContext.remainingBalance + totalBalanceDelta;

        if (!replyText) {
          try {
            const functionResponseParts: Part[] = validPairs.map((pair) => ({
              functionResponse: {
                id: pair.call.id,
                name: pair.toolCall.name,
                response: {
                  status:
                    pair.toolCall.name === 'registerExpense'
                      ? 'registered'
                      : pair.toolCall.name === 'updateExpense'
                        ? 'updated'
                        : 'deleted',
                  userName: budgetContext.userName,
                  data: pair.toolCall.args,
                  newRemainingBalance: projectedRemaining,
                },
              },
            }));

            if (functionResponseParts.length > 0) {
              const followUpContents: Content[] = [
                ...contents,
                extracted.rawContent,
                {
                  role: 'user',
                  parts: functionResponseParts,
                },
              ];

              const followUp = await generateWithFallback(
                ai,
                followUpContents,
                systemInstruction
              );
              const followUpExtracted = extractCandidateOutput(followUp.response);
              if (followUpExtracted.text) {
                replyText = followUpExtracted.text;
              }
            }
          } catch (followUpError) {
            console.warn(
              '[Assistant FollowUp] Se usará confirmación resumida tras gestionar gasto:',
              followUpError
            );
          }
        }

        if (!replyText) {
          const first = validPairs[0].toolCall;
          if (first.name === 'registerExpense') {
            replyText = `¡Listo, ${budgetContext.userName}! He guardado tu gasto de ${formatServerCOP(first.args.amount)} en ${first.args.category} (${first.args.description}) con fecha ${first.args.date}. Tu nuevo saldo disponible es ${formatServerCOP(projectedRemaining)}.`;
          } else if (first.name === 'updateExpense') {
            replyText = `¡Listo, ${budgetContext.userName}! He actualizado el gasto correctamente. Tu nuevo saldo disponible es ${formatServerCOP(projectedRemaining)}.`;
          } else {
            replyText = `¡Listo, ${budgetContext.userName}! He eliminado el gasto seleccionado. Tu nuevo saldo disponible es ${formatServerCOP(projectedRemaining)}.`;
          }
        }
      }

      if (!replyText && validatedCalls.length === 0) {
        replyText = `¿En qué te puedo ayudar con tu presupuesto mensual hoy, ${budgetContext.userName}?`;
      }

      res.status(200).json({
        reply: replyText,
        transcript: audioTranscript ?? undefined,
        functionCalls: validatedCalls,
      });
    } catch (error) {
      const meta = extractErrorMeta(error);
      console.error(`[Assistant Error ${meta.status}]`, meta.message);

      res.status(meta.status).json({
        error: meta.message,
        code: meta.status,
        details: meta.message,
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor Mi Presupuesto Mensual activo en http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error al iniciar el servidor:', err);
  process.exit(1);
});
