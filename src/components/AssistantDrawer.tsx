import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  FileAudio,
  ImagePlus,
  Mic,
  Pencil,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  CategorySummaryItem,
  CURRENT_ISO_DATE,
  ExpenseCategory,
  ExpenseEntry,
  formatCOP,
} from '../data/budgetData';

export interface AssistantExpenseRegistration {
  amount: number;
  date: string;
  description: string;
  category: ExpenseCategory;
}

export interface AssistantExpenseUpdate {
  expenseId: string;
  amount?: number;
  date?: string;
  description?: string;
  category?: ExpenseCategory;
}

export interface AssistantExpenseSummaryCard {
  expenseId: string;
  description: string;
  amount?: number;
  category?: string;
  date?: string;
}

export interface AssistantAttachmentPreview {
  kind: 'image' | 'audio';
  mimeType: string;
  name: string;
  previewUrl: string;
  base64Data: string;
}

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
  attachment?: {
    kind: 'image' | 'audio';
    mimeType: string;
    name: string;
    previewUrl: string;
  };
  transcript?: string;
  registeredExpenses?: AssistantExpenseRegistration[];
  updatedExpenses?: AssistantExpenseSummaryCard[];
  deletedExpenses?: AssistantExpenseSummaryCard[];
}

interface AssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  onUserNameChange: (name: string) => void;
  messages: AssistantChatMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<AssistantChatMessage[]>>;
  onRegisterExpense: (expense: AssistantExpenseRegistration) => void;
  onUpdateExpense: (update: AssistantExpenseUpdate) => void;
  onDeleteExpense: (expenseId: string) => void;
  expenses: ExpenseEntry[];
  monthlyBudget: number;
  totalIncomes: number;
  effectiveBudget: number;
  totalSpent: number;
  remainingBalance: number;
  categorySummary: CategorySummaryItem[];
}

const SUGGESTION_CHIPS = [
  'Gasté 500 en comida hoy',
  'Pagué 18.000 de transporte hoy',
  '¿Cuánto saldo me queda disponible?',
];

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const SAFE_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const SAFE_AUDIO_MIMES = new Set([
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

function normalizeMime(raw: string): string {
  return raw.split(';')[0].trim().toLowerCase();
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo leer el archivo.'));
      }
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo adjunto.'));
    reader.readAsDataURL(blob);
  });
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function AssistantDrawer({
  isOpen,
  onClose,
  userName,
  onUserNameChange,
  messages,
  onMessagesChange,
  onRegisterExpense,
  onUpdateExpense,
  onDeleteExpense,
  expenses,
  monthlyBudget,
  totalIncomes,
  effectiveBudget,
  totalSpent,
  remainingBalance,
  categorySummary,
}: AssistantDrawerProps) {
  const [inputValue, setInputValue] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [pendingAttachment, setPendingAttachment] =
    useState<AssistantAttachmentPreview | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  // User name inline edit state
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [nameDraft, setNameDraft] = useState<string>(userName);

  // Voice recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);

  // Live camera capture state
  const [isCameraOpen, setIsCameraOpen] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const discardRecordingRef = useRef<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setNameDraft(userName);
  }, [userName]);

  const stopAudioStream = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (audioStreamRef.current) {
      for (const track of audioStreamRef.current.getTracks()) {
        track.stop();
      }
      audioStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      for (const track of cameraStreamRef.current.getTracks()) {
        track.stop();
      }
      cameraStreamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    if (!isOpen) {
      discardRecordingRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      stopAudioStream();
      stopCameraStream();
      return;
    }

    const timeout = window.setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      inputRef.current?.focus();
    }, 80);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isCameraOpen) {
          stopCameraStream();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, isCameraOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
    }
  }, [isCameraOpen]);

  const handleSaveName = () => {
    const cleaned = nameDraft.trim().slice(0, 40);
    if (cleaned) {
      onUserNameChange(cleaned);
    } else {
      setNameDraft(userName);
    }
    setIsEditingName(false);
  };

  const processSelectedFile = async (file: File, expectedKind: 'image' | 'audio') => {
    setMediaNotice(null);

    if (file.size > MAX_FILE_BYTES) {
      setMediaNotice('El archivo supera el límite de 5 MB. Intenta con uno más liviano.');
      return;
    }

    const cleanMime = normalizeMime(file.type || '');
    if (expectedKind === 'image' && !SAFE_IMAGE_MIMES.has(cleanMime)) {
      setMediaNotice('Formato de imagen no compatible. Usa JPG, PNG o WebP.');
      return;
    }
    if (expectedKind === 'audio' && !SAFE_AUDIO_MIMES.has(cleanMime)) {
      setMediaNotice('Formato de audio no compatible. Usa MP3, WAV, M4A, OGG o WebM.');
      return;
    }

    try {
      const dataUrl = await readBlobAsDataUrl(file);
      const base64Data = dataUrl.split(',')[1] ?? '';
      if (!base64Data) {
        setMediaNotice('No se pudo leer el archivo seleccionado.');
        return;
      }

      setPendingAttachment({
        kind: expectedKind,
        mimeType: cleanMime,
        name: file.name || (expectedKind === 'image' ? 'recibo.jpg' : 'nota-de-voz.mp3'),
        previewUrl: dataUrl,
        base64Data,
      });
    } catch {
      setMediaNotice('Error al cargar el archivo. Intenta de nuevo.');
    }
  };

  const handleImageFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processSelectedFile(file, 'image');
  };

  const handleAudioFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processSelectedFile(file, 'audio');
  };

  const handleOpenCamera = async () => {
    setMediaNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraFallbackInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      cameraStreamRef.current = stream;
      setIsCameraOpen(true);
    } catch (err) {
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setMediaNotice(
          'Permiso de cámara denegado. Habilita la cámara en tu navegador o sube una imagen desde tu dispositivo.'
        );
      } else {
        cameraFallbackInputRef.current?.click();
      }
    }
  };

  const handleCapturePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setMediaNotice('La cámara aún se está iniciando. Intenta de nuevo en un segundo.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      stopCameraStream();
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64Data = dataUrl.split(',')[1] ?? '';

    stopCameraStream();

    if (base64Data) {
      setPendingAttachment({
        kind: 'image',
        mimeType: 'image/jpeg',
        name: `captura-${Date.now().toString().slice(-4)}.jpg`,
        previewUrl: dataUrl,
        base64Data,
      });
    }
  };

  const handleStartRecording = async () => {
    setMediaNotice(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMediaNotice(
        'Tu navegador no permite grabar audio directamente. Puedes subir un archivo de audio.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];
      discardRecordingRef.current = false;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const chosenType = preferredTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const shouldDiscard = discardRecordingRef.current;
        const chunks = [...audioChunksRef.current];
        const rawMime = recorder.mimeType || chosenType || 'audio/webm';
        stopAudioStream();

        if (shouldDiscard || chunks.length === 0) return;

        const cleanMime = normalizeMime(rawMime);
        const safeMime = SAFE_AUDIO_MIMES.has(cleanMime) ? cleanMime : 'audio/webm';
        const audioBlob = new Blob(chunks, { type: safeMime });

        if (audioBlob.size > MAX_FILE_BYTES) {
          setMediaNotice('La nota de voz superó los 5 MB. Graba un mensaje más corto.');
          return;
        }

        try {
          const dataUrl = await readBlobAsDataUrl(audioBlob);
          const base64Data = dataUrl.split(',')[1] ?? '';
          if (base64Data) {
            setPendingAttachment({
              kind: 'audio',
              mimeType: safeMime,
              name: 'Nota de voz',
              previewUrl: dataUrl,
              base64Data,
            });
          }
        } catch {
          setMediaNotice('No se pudo procesar la nota de voz grabada.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      stopAudioStream();
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setMediaNotice(
          'Permiso de micrófono denegado. Habilita el micrófono en tu navegador o carga un archivo de audio.'
        );
      } else if (errName === 'NotFoundError') {
        setMediaNotice(
          'No se detectó ningún micrófono conectado. Puedes subir un archivo de audio.'
        );
      } else {
        setMediaNotice('No fue posible iniciar la grabación de audio.');
      }
    }
  };

  const handleStopRecording = (discard: boolean) => {
    discardRecordingRef.current = discard;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopAudioStream();
    }
  };

  const sendMessage = async (
    rawText: string,
    attachmentOverride?: AssistantAttachmentPreview | null
  ) => {
    const trimmed = rawText.trim();
    const activeAttachment =
      attachmentOverride !== undefined ? attachmentOverride : pendingAttachment;

    if ((!trimmed && !activeAttachment) || isLoading) return;

    setMediaNotice(null);

    const displayUserText =
      trimmed ||
      (activeAttachment?.kind === 'image'
        ? `Imagen adjunta: ${activeAttachment.name}`
        : `Nota de voz adjunta: ${activeAttachment?.name ?? 'Audio'}`);

    const userMsg: AssistantChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: displayUserText,
      attachment: activeAttachment
        ? {
            kind: activeAttachment.kind,
            mimeType: activeAttachment.mimeType,
            name: activeAttachment.name,
            previewUrl: activeAttachment.previewUrl,
          }
        : undefined,
    };

    const nextHistory = [...messages, userMsg];
    onMessagesChange(nextHistory);
    setInputValue('');
    setPendingAttachment(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => !m.isError)
            .map((m) => ({
              role: m.role,
              text: m.transcript
                ? `${m.text}\n[Transcripción: ${m.transcript}]`
                : m.text,
            })),
          attachment: activeAttachment
            ? {
                kind: activeAttachment.kind,
                mimeType: activeAttachment.mimeType,
                data: activeAttachment.base64Data,
              }
            : undefined,
          budgetContext: {
            userName,
            monthlyBudget,
            totalIncomes,
            effectiveBudget,
            totalSpent,
            remainingBalance,
            currentDate: CURRENT_ISO_DATE,
            categories: categorySummary.map((c) => ({
              category: c.category,
              total: c.total,
              count: c.count,
            })),
            expenses: expenses.slice(0, 50).map((e) => ({
              id: e.id,
              description: e.description,
              category: e.category,
              amount: e.amount,
              isoDate: e.isoDate,
            })),
          },
        }),
      });

      let data: {
        reply?: string;
        transcript?: string;
        functionCalls?: Array<{
          name: string;
          args: Record<string, unknown>;
        }>;
        error?: string;
        code?: number;
        details?: string;
      } = {};

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        const statusCode = data.code ?? response.status;
        const technicalMessage =
          data.details ||
          data.error ||
          `Error HTTP ${response.status} al consultar el asistente.`;
        const upperMsg = technicalMessage.toUpperCase();

        let friendlyMessage: string;
        if (
          statusCode === 503 ||
          upperMsg.includes('503') ||
          upperMsg.includes('UNAVAILABLE') ||
          upperMsg.includes('HIGH DEMAND') ||
          upperMsg.includes('OVERLOADED')
        ) {
          friendlyMessage =
            'El asistente está muy solicitado en este momento. Por favor, intenta de nuevo en un minuto.';
        } else if (
          statusCode === 429 ||
          upperMsg.includes('429') ||
          upperMsg.includes('RESOURCE_EXHAUSTED') ||
          upperMsg.includes('QUOTA')
        ) {
          friendlyMessage =
            'He alcanzado mi límite de mensajes por ahora. Intenta de nuevo más tarde.';
        } else {
          friendlyMessage = technicalMessage;
        }

        onMessagesChange((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: friendlyMessage,
            isError: true,
          },
        ]);
        return;
      }

      const registeredExpenses: AssistantExpenseRegistration[] = [];
      const updatedExpenses: AssistantExpenseSummaryCard[] = [];
      const deletedExpenses: AssistantExpenseSummaryCard[] = [];

      if (Array.isArray(data.functionCalls)) {
        for (const fc of data.functionCalls) {
          if (fc.name === 'registerExpense' && fc.args) {
            const payload = fc.args as unknown as AssistantExpenseRegistration;
            onRegisterExpense(payload);
            registeredExpenses.push(payload);
          } else if (fc.name === 'updateExpense' && fc.args) {
            const updatePayload = fc.args as unknown as AssistantExpenseUpdate;
            if (typeof updatePayload.expenseId === 'string') {
              const prevMatch = expenses.find(
                (item) => item.id === updatePayload.expenseId
              );
              onUpdateExpense(updatePayload);
              updatedExpenses.push({
                expenseId: updatePayload.expenseId,
                description:
                  updatePayload.description ?? prevMatch?.description ?? 'Gasto actualizado',
                amount: updatePayload.amount ?? prevMatch?.amount,
                category: updatePayload.category ?? prevMatch?.category,
                date: updatePayload.date ?? prevMatch?.isoDate,
              });
            }
          } else if (fc.name === 'deleteExpense' && fc.args) {
            const expenseId =
              typeof fc.args.expenseId === 'string' ? fc.args.expenseId : '';
            if (expenseId) {
              const prevMatch = expenses.find((item) => item.id === expenseId);
              onDeleteExpense(expenseId);
              deletedExpenses.push({
                expenseId,
                description: prevMatch?.description ?? 'Gasto eliminado',
                amount: prevMatch?.amount,
                category: prevMatch?.category,
                date: prevMatch?.isoDate,
              });
            }
          }
        }
      }

      const assistantReply =
        data.reply?.trim() ||
        (registeredExpenses.length > 0
          ? `¡Listo, ${userName}! He guardado tu gasto correctamente.`
          : updatedExpenses.length > 0
            ? `¡Listo, ${userName}! He actualizado tu gasto correctamente.`
            : deletedExpenses.length > 0
              ? `¡Listo, ${userName}! He eliminado el gasto correctamente.`
              : 'No recibí contenido en la respuesta. ¿Puedes intentar de nuevo?');

      onMessagesChange((prev) => {
        const updatedWithTranscript =
          data.transcript && activeAttachment?.kind === 'audio'
            ? prev.map((msg) =>
                msg.id === userMsg.id ? { ...msg, transcript: data.transcript } : msg
              )
            : prev;

        return [
          ...updatedWithTranscript,
          {
            id: `ast-${Date.now()}`,
            role: 'assistant',
            text: assistantReply,
            registeredExpenses:
              registeredExpenses.length > 0 ? registeredExpenses : undefined,
            updatedExpenses:
              updatedExpenses.length > 0 ? updatedExpenses : undefined,
            deletedExpenses:
              deletedExpenses.length > 0 ? deletedExpenses : undefined,
          },
        ];
      });
    } catch (error) {
      const technical =
        error instanceof Error
          ? error.message
          : 'No fue posible conectar con el servidor del asistente.';

      onMessagesChange((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: technical,
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendMessage(inputValue);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/35 dark:bg-black/65 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          {/* Slide-over Drawer */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="assistant-drawer-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full max-w-md h-full bg-[#F7F9F7] dark:bg-[#131C17] border-l border-white dark:border-slate-800 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-white dark:bg-[#1A241F] border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-2xl bg-[#5B3DF5] text-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="assistant-drawer-title"
                    className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate"
                  >
                    Asistente financiero
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Texto, recibos en imagen o notas de voz
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar asistente"
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Dynamic Context Bar: User Name + Available Balance */}
            <div className="px-5 py-2.5 bg-[#EFF5F0] dark:bg-[#16221B] border-b border-emerald-900/10 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                {isEditingName ? (
                  <div className="flex items-center gap-1">
                    <label htmlFor="assistant-user-name" className="sr-only">
                      Tu nombre
                    </label>
                    <input
                      id="assistant-user-name"
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveName();
                        }
                      }}
                      maxLength={40}
                      className="w-28 bg-white dark:bg-[#131C17] border border-emerald-700/30 dark:border-emerald-600/50 rounded-lg px-2 py-0.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0E5231]"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleSaveName}
                      aria-label="Guardar nombre"
                      className="p-1 rounded-md bg-[#0E5231] text-white hover:bg-[#0A3E24] cursor-pointer"
                    >
                      <Check className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingName(true)}
                    title="Cambiar tu nombre"
                    className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 hover:text-[#0E5231] dark:hover:text-emerald-300 font-medium cursor-pointer"
                  >
                    <span>Hola, {userName}</span>
                    <Pencil className="w-3 h-3 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 dark:text-slate-400">Disponible:</span>
                <span
                  className={`font-display font-bold tabular-nums ${
                    remainingBalance >= 0
                      ? 'text-[#0E5231] dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {formatCOP(remainingBalance)}
                </span>
              </div>
            </div>

            {/* Camera Capture Overlay */}
            {isCameraOpen && (
              <div className="p-4 bg-slate-900 text-white space-y-3 shrink-0">
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCapturePhoto()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] text-xs font-semibold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tomar foto del recibo</span>
                  </button>
                </div>
              </div>
            )}

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';

                if (isUser) {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#5B3DF5] text-white px-4 py-2.5 text-sm leading-relaxed shadow-xs space-y-2">
                        {msg.attachment?.kind === 'image' && (
                          <img
                            src={msg.attachment.previewUrl}
                            alt={msg.attachment.name}
                            className="w-full max-h-48 object-cover rounded-xl border border-white/20"
                          />
                        )}
                        {msg.attachment?.kind === 'audio' && (
                          <div className="rounded-xl bg-white/15 p-2 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-white/95">
                              <FileAudio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{msg.attachment.name}</span>
                            </div>
                            <audio
                              controls
                              src={msg.attachment.previewUrl}
                              className="w-full h-8"
                            />
                          </div>
                        )}
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                        {msg.transcript && (
                          <p className="text-[11px] text-white/85 border-t border-white/20 pt-1.5">
                            Transcripción: &ldquo;{msg.transcript}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }

                if (msg.isError) {
                  return (
                    <div key={msg.id} className="flex justify-start">
                      <div
                        role="alert"
                        className="max-w-[90%] rounded-2xl rounded-bl-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 text-rose-900 dark:text-rose-200 px-4 py-3 text-sm leading-relaxed flex items-start gap-2.5"
                      >
                        <AlertCircle
                          className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex flex-col items-start gap-2">
                    <div className="max-w-[90%] rounded-2xl rounded-bl-md bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 px-4 py-3 text-sm leading-relaxed shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>

                    {msg.registeredExpenses &&
                      msg.registeredExpenses.map((exp, idx) => (
                        <div
                          key={`${msg.id}-exp-${idx}`}
                          className="max-w-[90%] w-full rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 px-3.5 py-2.5 flex items-start gap-2.5"
                        >
                          <CheckCircle2
                            className="w-4.5 h-4.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 text-xs">
                            <p className="font-display font-semibold text-emerald-900 dark:text-emerald-200">
                              Gasto registrado correctamente
                            </p>
                            <p className="mt-0.5 text-emerald-800 dark:text-emerald-300 font-medium">
                              {exp.description} ·{' '}
                              <span className="font-bold tabular-nums">
                                {formatCOP(exp.amount)}
                              </span>
                            </p>
                            <p className="text-emerald-700/90 dark:text-emerald-400/90">
                              {exp.category} · {exp.date}
                            </p>
                          </div>
                        </div>
                      ))}

                    {msg.updatedExpenses &&
                      msg.updatedExpenses.map((exp, idx) => (
                        <div
                          key={`${msg.id}-upd-${idx}`}
                          className="max-w-[90%] w-full rounded-2xl bg-indigo-50 dark:bg-indigo-950/55 border border-indigo-200 dark:border-indigo-800/70 px-3.5 py-2.5 flex items-start gap-2.5"
                        >
                          <Pencil
                            className="w-4 h-4 text-[#5B3DF5] dark:text-indigo-300 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 text-xs">
                            <p className="font-display font-semibold text-indigo-950 dark:text-indigo-200">
                              Gasto actualizado
                            </p>
                            <p className="mt-0.5 text-indigo-900 dark:text-indigo-300 font-medium">
                              {exp.description}
                              {exp.amount !== undefined && (
                                <>
                                  {' · '}
                                  <span className="font-bold tabular-nums">
                                    {formatCOP(exp.amount)}
                                  </span>
                                </>
                              )}
                            </p>
                            {(exp.category || exp.date) && (
                              <p className="text-indigo-700/90 dark:text-indigo-400/90">
                                {[exp.category, exp.date].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}

                    {msg.deletedExpenses &&
                      msg.deletedExpenses.map((exp, idx) => (
                        <div
                          key={`${msg.id}-del-${idx}`}
                          className="max-w-[90%] w-full rounded-2xl bg-rose-50 dark:bg-rose-950/55 border border-rose-200 dark:border-rose-800/70 px-3.5 py-2.5 flex items-start gap-2.5"
                        >
                          <Trash2
                            className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 text-xs">
                            <p className="font-display font-semibold text-rose-900 dark:text-rose-200">
                              Gasto eliminado
                            </p>
                            <p className="mt-0.5 text-rose-800 dark:text-rose-300 font-medium">
                              {exp.description}
                              {exp.amount !== undefined && (
                                <>
                                  {' · '}
                                  <span className="font-bold tabular-nums">
                                    {formatCOP(exp.amount)}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                );
              })}

              {/* Typing indicator (dots animation) */}
              {isLoading && (
                <div className="flex justify-start" aria-live="polite">
                  <div className="rounded-2xl rounded-bl-md bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 px-4 py-3 flex items-center gap-2 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#5B3DF5] animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#5B3DF5] animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#5B3DF5] animate-bounce" />
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      escribiendo...
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Suggestions on fresh conversation */}
            {messages.length <= 1 && !isLoading && !pendingAttachment && !isRecording && (
              <div className="px-4 sm:px-5 pb-2.5 flex flex-wrap gap-1.5 shrink-0">
                {SUGGESTION_CHIPS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendMessage(suggestion, null)}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-[#1A241F] hover:bg-[#F3F1FF] dark:hover:bg-[#261E47] border border-slate-200/90 dark:border-slate-700 hover:border-[#5B3DF5]/35 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#5B3DF5] dark:hover:text-indigo-300 transition-colors cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            {/* Media permission / validation notice */}
            {mediaNotice && (
              <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  <span>{mediaNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMediaNotice(null)}
                  aria-label="Cerrar aviso"
                  className="p-0.5 rounded-full text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Pending Image / Audio Attachment Preview */}
            {pendingAttachment && (
              <div className="mx-4 mb-2 p-2.5 rounded-2xl bg-white dark:bg-[#1A241F] border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {pendingAttachment.kind === 'image' ? (
                    <img
                      src={pendingAttachment.previewUrl}
                      alt={pendingAttachment.name}
                      className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-[#F3F1FF] dark:bg-[#261E47] text-[#5B3DF5] dark:text-indigo-300 flex items-center justify-center shrink-0">
                      <FileAudio className="w-5 h-5" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {pendingAttachment.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {pendingAttachment.kind === 'image'
                        ? 'Imagen lista para analizar'
                        : 'Audio listo para transcribir'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingAttachment(null)}
                  aria-label="Quitar archivo adjunto"
                  className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Active Voice Recording Bar */}
            {isRecording && (
              <div className="mx-4 mb-2 px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
                  <span>Grabando nota de voz · {formatDuration(recordingSeconds)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStopRecording(true)}
                    className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-700 text-xs font-medium text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStopRecording(false)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                    <span>Listo</span>
                  </button>
                </div>
              </div>
            )}

            {/* Hidden File Inputs */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleImageFileChange(e)}
              className="hidden"
            />
            <input
              ref={cameraFallbackInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleImageFileChange(e)}
              className="hidden"
            />
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => void handleAudioFileChange(e)}
              className="hidden"
            />

            {/* Composer & Multimodal Controls */}
            <div className="p-3.5 sm:p-4 bg-white dark:bg-[#1A241F] border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F3F6F4] dark:bg-[#131C17] hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#0E5231] dark:hover:text-emerald-300 border border-slate-200/70 dark:border-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Recibo / Imagen</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => void handleOpenCamera()}
                  aria-label="Tomar foto con cámara"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F3F6F4] dark:bg-[#131C17] hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#0E5231] dark:hover:text-emerald-300 border border-slate-200/70 dark:border-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cámara</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => audioInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F3F6F4] dark:bg-[#131C17] hover:bg-[#F3F1FF] dark:hover:bg-[#261E47] text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#5B3DF5] dark:hover:text-indigo-300 border border-slate-200/70 dark:border-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <FileAudio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Audio</span>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <label htmlFor="assistant-chat-input" className="sr-only">
                  Escribe un gasto o pregunta sobre tu presupuesto
                </label>
                <input
                  ref={inputRef}
                  id="assistant-chat-input"
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isLoading}
                  placeholder="Escribe un gasto o adjunta recibo / voz..."
                  maxLength={500}
                  className="flex-1 bg-[#F7F9F7] dark:bg-[#131C17] border border-slate-200 dark:border-slate-700 rounded-full px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#5B3DF5]/25 focus:border-[#5B3DF5] disabled:opacity-60 transition-shadow"
                />

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    isRecording ? handleStopRecording(false) : void handleStartRecording()
                  }
                  aria-label={isRecording ? 'Detener grabación' : 'Grabar nota de voz'}
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5] ${
                    isRecording
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-[#F3F1FF] dark:bg-[#261E47] hover:bg-[#E7E2FF] dark:hover:bg-[#33295E] text-[#5B3DF5] dark:text-indigo-300'
                  }`}
                >
                  {isRecording ? (
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="submit"
                  disabled={
                    isLoading ||
                    isRecording ||
                    (inputValue.trim().length === 0 && !pendingAttachment)
                  }
                  aria-label="Enviar mensaje"
                  className="w-10 h-10 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
