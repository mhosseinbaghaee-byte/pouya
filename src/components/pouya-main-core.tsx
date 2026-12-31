import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Brain,
  GraduationCap,
  Languages,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { askPouya, speakPouya, validatePouyaCorrection, type ChatMode } from "@/lib/ai";
import { learningBriefForPrompt, noteInteraction } from "@/lib/learning-memory";
import { correctionBriefForPrompt, saveVerifiedCorrection } from "@/lib/correction-memory";
import { prepareConversationMessages } from "@/lib/conversation-context";
import { diagramTag, matchDiagram } from "@/lib/lesson-diagrams";
import { localTutorReply } from "@/lib/library";
import {
  langById,
  localeForLangCode,
  type LangCode,
  type Level,
} from "@/lib/topics";
import { saveNote, titleFromBody, type FolderId } from "@/lib/vault";
import {
  deleteChatSession,
  formatSessionDate,
  getChatSession,
  listChatSessions,
  upsertChatSession,
  type ChatSession,
} from "@/lib/chat-history";
import { cn } from "@/lib/utils";
import { PouyaStage, type StageMood } from "./pouya-stage";
import { CoachesPane } from "./coaches-pane";
import { AccountPane } from "./account-pane";
import { loadProfile } from "@/lib/profile";
import { canUseChat, incrementChatUsage, loadSubscription } from "@/lib/subscription";
import { ChatPane, LivePane, QuizPane, VaultPane } from "./pouya-panes";
import { PouyaVoiceCall, type VoicePhase } from "./pouya-voice-call";

type Tab = "chat" | "live" | "quiz" | "vault" | "coaches" | "account";
type ChatMsg = { role: "user" | "assistant"; content: string; image?: string };

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const INTRO_KEY = "pouya-intro-seen";

function spokenSlice(text: string) {
  const clean = text
    .replace(/\[diagram:[^\]]+\]/gi, " ")
    .replace(/\[shape:[^\]]+\]/gi, " ")
    .replace(/[#>*`]/g, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= 900) return clean;
  const cut = clean.slice(0, 900);
  const mark = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("؟"), cut.lastIndexOf("!"), cut.lastIndexOf("?"));
  return mark > 80 ? cut.slice(0, mark + 1) : cut;
}

export function PouyaMainApp() {
  const [tab, setTab] = useState<Tab>("chat");
  const [coachesInitialView, setCoachesInitialView] = useState<"coaches" | "lessons">("coaches");
  const [level, setLevel] = useState<Level>("teen");
  const [voiceOn, setVoiceOn] = useState(false);
  const [_mood, setMood] = useState<StageMood>("idle");
  const [mode, setMode] = useState<ChatMode>("chat");
  const [lang, setLang] = useState<LangCode>("en");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const messagesRef = useRef<ChatMsg[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const voiceActiveRef = useRef(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<BrowserSpeechRecognition | null>(null);
  const micBaseDraftRef = useRef("");
  const micFinalTextRef = useRef("");
  const [listening, setListening] = useState(false);
  const [assistantId, setAssistantId] = useState<string | undefined>(undefined);
  const [introDone, setIntroDone] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [voiceCall, setVoiceCall] = useState(false);
  const [callMuted, setCallMuted] = useState(false);
  const [voicePhase, setVoicePhase] = useState<VoicePhase>("idle");
  const voiceCallRef = useRef(false);
  const callMutedRef = useRef(false);
  const busyRef = useRef(false);
  const voiceOnRef = useRef(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const stick = () => {
      try {
        el.scrollTop = el.scrollHeight;
        el.scrollTo?.({ top: el.scrollHeight, behavior: "auto" });
      } catch {
        el.scrollTop = el.scrollHeight;
      }
    };
    stick();
    const raf = requestAnimationFrame(() => {
      stick();
      requestAnimationFrame(stick);
    });
    const t1 = window.setTimeout(stick, 40);
    const t2 = window.setTimeout(stick, 120);
    const t3 = window.setTimeout(stick, 280);
    const t4 = window.setTimeout(stick, 500);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [messages, typed, busy, tab]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    try {
      const prof = loadProfile();
      if (prof.level === "kid" || prof.level === "teen" || prof.level === "adult") setLevel(prof.level);
      setVoiceOn(prof.voiceOn === true);
      if (prof.preferredAssistantId) setAssistantId(prof.preferredAssistantId);
    } catch { /* ignore */ }
    try {
      if (sessionStorage.getItem(INTRO_KEY) === "1") setIntroDone(true);
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    voiceOnRef.current = voiceOn;
  }, [voiceOn]);

  useEffect(() => {
    if (!messages.some((x) => x.role === "assistant")) return;
    if (!messages.some((x) => x.role === "user")) return;
    const saved = upsertChatSession({ id: sessionId, messages });
    if (saved && saved.id !== sessionId) setSessionId(saved.id);
    setHistoryTick((n) => n + 1);
  }, [messages, sessionId]);

  const redShell = tab === "chat" || tab === "live";

  function ensureDiagram(userText: string, reply: string) {
    if (/\[diagram:/i.test(reply)) return reply;
    const d = matchDiagram(userText);
    if (!d) return reply;
    return `${reply}\n\n${diagramTag(d.id)}`;
  }

  async function playVoice(text: string) {
    if (!voiceCallRef.current && !voiceOnRef.current) return;
    const spoken = spokenSlice(text);
    if (!spoken) return;
    const finish = () => {
      voiceActiveRef.current = false;
      setMood("idle");
      if (voiceCallRef.current) setVoicePhase(callMutedRef.current ? "idle" : "listen");
    };
    const hasFa = /[\u0600-\u06FF]/.test(spoken);
    const speakLang = hasFa ? "fa-IR" : langById(lang).locale;
    try {
      const res = await speakPouya({ data: { text: spoken, lang: speakLang } });
      if (res && typeof res === "object" && "ok" in res && res.ok && "audio" in res && res.audio) {
        audioRef.current?.pause();
        window.speechSynthesis?.cancel();
        const url = `data:${(res as { mime?: string }).mime || "audio/mpeg"};base64,${res.audio}`;
        const audio = new Audio(url);
        audioRef.current = audio;
        voiceActiveRef.current = true;
        setMood("talk");
        if (voiceCallRef.current) setVoicePhase("talk");
        await new Promise<void>((resolve) => {
          audio.onended = () => { finish(); resolve(); };
          audio.onerror = () => { finish(); resolve(); };
          void audio.play().catch(() => { finish(); resolve(); });
        });
        return;
      }
    } catch {
      voiceActiveRef.current = false;
    }
    try {
      if (!window.speechSynthesis) { finish(); return; }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(spoken);
      u.lang = speakLang;
      u.rate = 1;
      voiceActiveRef.current = true;
      setMood("talk");
      if (voiceCallRef.current) setVoicePhase("talk");
      await new Promise<void>((resolve) => {
        u.onend = () => { finish(); resolve(); };
        u.onerror = () => { finish(); resolve(); };
        window.speechSynthesis.speak(u);
      });
      return;
    } catch { /* ignore */ }
    finish();
  }

  async function send(
    text: string,
    nextMode: ChatMode = mode,
    nextLang?: LangCode,
    attachment?: { name: string; mime: string; dataUrl: string },
    requestAssistantId?: string,
  ) {
    let content = text.trim();
    if (!content && attachment)
      content = `این ${attachment.mime.startsWith("image/") ? "عکس/جزوه" : "فایل"} را بررسی کن.`;
    if ((!content && !attachment) || busy) return;
    try {
      const sub = loadSubscription();
      const gate = canUseChat(sub.planId);
      if (!gate.ok) {
        toast.error("سقف گفتگوی امروز این پلن تمام شده.");
        return;
      }
    } catch { /* ignore */ }
    const useLang = nextLang ?? lang;
    // Use the explicitly selected coach for this request; React state updates are asynchronous.
    const effectiveAssistantId = requestAssistantId ?? assistantId;
    setMode(nextMode);
    if (nextLang) setLang(nextLang);
    setDraft("");
    if (nextMode === "live") setTab("live");
    else setTab("chat");
    const userMsg: ChatMsg = {
      role: "user",
      content,
      image: attachment?.mime.startsWith("image/") ? attachment.dataUrl : undefined,
    };
    const history: ChatMsg[] = [...messages, userMsg];
    const contextMessages = prepareConversationMessages(history);
    setMessages(history);
    setBusy(true);
    busyRef.current = true;
    setMood("think");
    audioRef.current?.pause();
    voiceActiveRef.current = false;
    try {
      const res = await askPouya({
        data: {
          messages: contextMessages,
          image: attachment?.mime.startsWith("image/") ? attachment.dataUrl : undefined,
          level,
          mode: nextMode,
          lang: nextMode === "live" ? useLang : undefined,
          assistantId: effectiveAssistantId,
          learningBrief: learningBriefForPrompt(),
          correctionBrief: correctionBriefForPrompt(content),
        },
      });
      const reply =
        res && typeof res === "object" && "ok" in res && res.ok && "text" in res && typeof res.text === "string"
          ? res.text
          : localTutorReply({ messages: contextMessages, mode: nextMode, lang: useLang });
      const withFig = ensureDiagram(content, reply);
      setMood("talk");
      if (voiceCallRef.current || voiceOnRef.current) void playVoice(withFig);
      setMessages([...history, { role: "assistant", content: withFig }]);
      try {
        noteInteraction({ userText: content, kind: "ask" });
        incrementChatUsage();
      } catch { /* ignore */ }
      setTyped("");
      if (!voiceActiveRef.current) setMood("idle");
    } catch {
      const reply = localTutorReply({ messages: contextMessages, mode: nextMode, lang: useLang });
      const withFig = ensureDiagram(content, reply);
      setMood("talk");
      if (voiceCallRef.current || voiceOnRef.current) void playVoice(withFig);
      setMessages([...history, { role: "assistant", content: withFig }]);
      setTyped("");
      if (!voiceActiveRef.current) setMood("idle");
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }

  async function submitCorrection(question: string, answer: string, feedback: string, messageIndex: number) {
    const cleanFeedback = feedback.trim();
    if (cleanFeedback.length < 3) return;
    try {
      const context = messagesRef.current.slice(Math.max(0, messageIndex - 3), messageIndex + 1)
        .map((item) => `${item.role === "user" ? "کاربر" : "پویا"}: ${item.content}`)
        .join("\n")
        .slice(0, 5000);
      const result = await validatePouyaCorrection({
        data: {
          question: question.slice(0, 2400),
          originalAnswer: answer.slice(0, 12000),
          feedback: cleanFeedback.slice(0, 3000),
          conversationContext: context,
        },
      });
      if (!result || !("ok" in result) || !result.ok) {
        toast.error("پویا نتوانست اصلاح را با اطمینان بررسی کند؛ چیزی ذخیره نشد.");
        return;
      }
      if (result.status === "confirmed" || result.status === "partially_confirmed") {
        const corrected = result.correctedAnswer.trim();
        const saved = saveVerifiedCorrection({
          question,
          originalAnswer: answer,
          feedback: cleanFeedback,
          correctedAnswer: corrected,
          status: result.status,
          rationale: result.rationale,
        });
        if (!saved) {
          toast.error("اصلاح تأیید شد، اما ذخیره محلی انجام نشد.");
          return;
        }
        setMessages((current) => current.map((item, index) =>
          index === messageIndex && item.role === "assistant" && item.content === answer
            ? { ...item, content: corrected }
            : item
        ));
        toast.success(result.status === "confirmed"
          ? "خطا تأیید و پاسخ اصلاح‌شده ذخیره شد."
          : "بخشی از پاسخ اشتباه بود؛ نسخه اصلاح‌شده ذخیره شد.");
        return;
      }
      if (result.status === "rejected") {
        toast.message("بازبینی پویا این اصلاح را تأیید نکرد؛ در حافظه ذخیره نشد.", {
          description: result.rationale,
        });
        return;
      }
      toast.message("برای داوری مطمئن، اطلاعات یا منبع دقیق‌تری لازم است؛ چیزی ذخیره نشد.");
    } catch {
      toast.error("بررسی اصلاح با خطا مواجه شد؛ چیزی ذخیره نشد.");
    }
  }

  function newChat() {
    stopMic();
    audioRef.current?.pause();
    voiceActiveRef.current = false;
    setMessages([]);
    setSessionId(undefined);
    setTyped("");
    setMode(tab === "live" ? "live" : "chat");
    setMood("idle");
  }

  function openHistorySession(id: string) {
    const s = getChatSession(id);
    if (!s) return;
    stopMic();
    audioRef.current?.pause();
    setSessionId(s.id);
    setMessages(s.messages.map((x) => ({ role: x.role, content: x.content })));
    setTyped("");
    setTab("chat");
    setMode("chat");
    setMood("idle");
  }

  function removeHistorySession(id: string) {
    deleteChatSession(id);
    if (sessionId === id) {
      setSessionId(undefined);
      setMessages([]);
    }
    setHistoryTick((n) => n + 1);
  }

  const historyItems = (() => {
    void historyTick;
    if (typeof window === "undefined") return [] as { id: string; title: string; when: string }[];
    try {
      return listChatSessions()
        .filter((s: ChatSession) => s && s.id && Array.isArray(s.messages) && s.messages.some((m) => m.role === "user"))
        .map((s: ChatSession) => ({
          id: s.id,
          title: (s.title || "گفتگو").slice(0, 60),
          when: formatSessionDate(s.updatedAt || s.createdAt || ""),
        }));
    } catch {
      return [] as { id: string; title: string; when: string }[];
    }
  })();

  function stopMic() {
    try { recRef.current?.stop(); } catch { /* ignore */ }
    setListening(false);
  }

  function toggleMic(forMode: ChatMode = mode) {
    const SR = getSpeechRecognition();
    if (!SR) { toast.error("تشخیص گفتار در این مرورگر در دسترس نیست؛ Chrome یا Edge را امتحان کن."); return; }
    if (listening) { stopMic(); setMood("idle"); return; }
    if (busy) return;
    if (forMode === "live") {
      const rec = new SR();
      rec.lang = localeForLangCode(lang);
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (ev) => {
        const said = (ev.results[0]?.[0]?.transcript || "").trim();
        if (said) void send(said, "live");
      };
      rec.onend = () => { setListening(false); if (recRef.current === rec) recRef.current = null; };
      rec.onerror = () => { setListening(false); if (recRef.current === rec) recRef.current = null; setMood("idle"); };
      recRef.current = rec;
      setListening(true);
      setMood("listen");
      try { rec.start(); } catch { toast.error("میکروفون شروع نشد."); stopMic(); setMood("idle"); }
      return;
    }
    micBaseDraftRef.current = draft.trimEnd();
    micFinalTextRef.current = "";
    const rec = new SR();
    rec.lang = forMode === "live" ? localeForLangCode(lang) : "fa-IR";
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (ev) => {
      let finalText = "";
      let interimText = "";
      for (let i = 0; i < ev.results.length; i++) {
        const result = ev.results[i];
        const transcript = (result?.[0]?.transcript || "").trim();
        if (!transcript) continue;
        if (result.isFinal) finalText += transcript + " ";
        else interimText += transcript + " ";
      }
      micFinalTextRef.current = finalText.trim();
      const spoken = [micBaseDraftRef.current, micFinalTextRef.current, interimText.trim()].filter(Boolean).join(" ");
      setDraft(spoken);
    };
    rec.onend = () => {
      const spoken = [micBaseDraftRef.current, micFinalTextRef.current].filter(Boolean).join(" ");
      setDraft(spoken);
      setListening(false);
      if (recRef.current === rec) recRef.current = null;
      if (!busyRef.current && !voiceActiveRef.current) setMood("idle");
    };
    rec.onerror = () => {
      setListening(false);
      if (recRef.current === rec) recRef.current = null;
      const spoken = [micBaseDraftRef.current, micFinalTextRef.current].filter(Boolean).join(" ");
      setDraft(spoken);
      setMood("idle");
    };
    recRef.current = rec;
    setListening(true);
    setMood("listen");
    try {
      rec.start();
    } catch {
      toast.error("میکروفون شروع نشد.");
      stopMic();
      setMood("idle");
    }
  }

  function startCallListen() {
    if (!voiceCallRef.current || callMutedRef.current || busyRef.current) return;
    const SR = getSpeechRecognition();
    if (!SR) return;
    stopMic();
    const rec = new SR();
    rec.lang = "fa-IR";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (ev) => {
      const said = (ev.results[0]?.[0]?.transcript || "").trim();
      if (said) void sendVoice(said);
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (voiceCallRef.current && !callMutedRef.current && !busyRef.current && !voiceActiveRef.current) {
        window.setTimeout(() => startCallListen(), 280);
      }
    };
    rec.onerror = () => {
      setListening(false);
      recRef.current = null;
      if (voiceCallRef.current) setVoicePhase("idle");
    };
    recRef.current = rec;
    setListening(true);
    setMood("listen");
    setVoicePhase("listen");
    try {
      window.speechSynthesis?.cancel();
      audioRef.current?.pause();
      rec.start();
    } catch {
      stopMic();
      setVoicePhase("idle");
    }
  }

  async function sendVoice(text: string) {
    const content = text.trim();
    if (!content || busyRef.current) return;
    try {
      const sub = loadSubscription();
      const gate = canUseChat(sub.planId);
      if (!gate.ok) {
        toast.error("سقف گفتگوی امروز تمام شده.");
        setVoicePhase("idle");
        return;
      }
    } catch { /* ignore */ }
    stopMic();
    setDraft("");
    const history: ChatMsg[] = [...messagesRef.current, { role: "user", content }];
    const contextMessages = prepareConversationMessages(history);
    setMessages(history);
    setBusy(true);
    busyRef.current = true;
    setMood("think");
    setVoicePhase("think");
    try {
      const res = await askPouya({
        data: {
          messages: contextMessages,
          level,
          mode: "chat",
          assistantId,
          learningBrief: learningBriefForPrompt(),
          correctionBrief: correctionBriefForPrompt(content),
        },
      });
      const reply =
        res && typeof res === "object" && "ok" in res && res.ok && "text" in res && typeof res.text === "string"
          ? res.text
          : localTutorReply({ messages: contextMessages, mode: "chat" });
      const withFig = ensureDiagram(content, reply);
      setMessages([...history, { role: "assistant", content: withFig }]);
      try {
        noteInteraction({ userText: content, kind: "ask" });
        incrementChatUsage();
      } catch { /* ignore */ }
      setMood("talk");
      setVoicePhase("talk");
      await playVoice(withFig);
    } catch {
      const reply = localTutorReply({ messages: contextMessages, mode: "chat" });
      const withFig = ensureDiagram(content, reply);
      setMessages([...history, { role: "assistant", content: withFig }]);
      await playVoice(withFig);
    } finally {
      setBusy(false);
      busyRef.current = false;
      if (voiceCallRef.current && !callMutedRef.current) startCallListen();
      else if (voiceCallRef.current) setVoicePhase("idle");
    }
  }

  async function openVoiceCall() {
    stopMic();
    voiceCallRef.current = true;
    callMutedRef.current = false;
    setCallMuted(false);
    setVoiceCall(true);
    setVoicePhase("talk");
    const greeting = "سلام، من پویا هستم. هر چیزی که تو ذهنت هست بگو تا کمکت کنم.";
    if (!messagesRef.current.length) {
      setMessages([{ role: "assistant", content: greeting }]);
      await playVoice(greeting);
    }
    if (voiceCallRef.current && !callMutedRef.current) startCallListen();
  }

  function closeVoiceCall() {
    voiceCallRef.current = false;
    callMutedRef.current = false;
    stopMic();
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
    voiceActiveRef.current = false;
    busyRef.current = false;
    setBusy(false);
    setVoiceCall(false);
    setCallMuted(false);
    setVoicePhase("idle");
    setMood("idle");
  }

  function toggleCallMute() {
    const next = !callMutedRef.current;
    callMutedRef.current = next;
    setCallMuted(next);
    if (next) {
      stopMic();
      setVoicePhase("idle");
    } else if (voiceCallRef.current && !busyRef.current) {
      startCallListen();
    }
  }

  function saveLast(folder: FolderId = "knowledge") {
    const last = [...messages].reverse().find((m) => m.role === "assistant");
    if (!last) {
      toast.error("هنوز جوابی برای ذخیره نیست.");
      return;
    }
    saveNote({ folder, title: titleFromBody(last.content), body: last.content, source: "chat" });
    toast.success("در گاوصندوق ذخیره شد.");
  }

  function openLivePractice() {
    setTab("live");
    setMode("live");
  }

  if (!hydrated) {
    return <div className="min-h-dvh w-full bg-stage" aria-busy="true" />;
  }

  if (!introDone) {
    return (
      <button
        type="button"
        className="relative flex min-h-dvh w-full flex-col items-center justify-end overflow-hidden bg-stage text-cream"
        onClick={() => {
          try { sessionStorage.setItem(INTRO_KEY, "1"); } catch { /* ignore */ }
          setIntroDone(true);
        }}
      >
        <PouyaStage mood="idle" caption="" immersive showCaption={false} />
        <div className="relative z-10 flex w-full flex-col items-center gap-2 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-8">
          <p className="font-display text-2xl font-medium tracking-tight">سلام، من پویا هستم</p>
          <p className="text-sm text-cream/80">مربی زنده دانش و زبان</p>
          <p className="mt-6 text-xs text-cream/60">برای ادامه لمس کن</p>
        </div>
      </button>
    );
  }

  return (
    <div
      className={cn(
        "flex min-h-dvh w-full min-w-0 flex-col overflow-x-hidden text-fg",
        redShell ? "bg-stage" : "bg-background",
      )}
      dir="rtl"
    >
      <header
        className={cn(
          "flex w-full shrink-0 flex-col gap-2 px-3 pt-[max(0.55rem,env(safe-area-inset-top))] pb-2 sm:px-4",
          redShell
            ? "border-b border-white/10 bg-stage-deep/30 backdrop-blur-md"
            : "border-b border-border bg-card/80 backdrop-blur-md",
        )}
      >
        <nav
          className={cn("pouya-glass-nav w-full min-w-0", redShell && "pouya-glass-nav-on-red")}
          aria-label="بخش‌ها"
        >
          {(
            [
              ["chat", "گفتگو", MessageCircle],
              ["live", "زبان", Languages],
              ["coaches", "مربی‌ها", BookOpen],
              ["quiz", "آزمون", GraduationCap],
              ["vault", "مغز دوم", Brain],
              ["account", "حساب", Bookmark],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (id === "coaches") setCoachesInitialView("coaches");
                setTab(id);
              }}
              className={cn(
                "inline-flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] touch-manipulation sm:text-xs",
                tab === id
                  ? redShell
                    ? "bg-white text-ink"
                    : "bg-stage text-cream"
                  : redShell
                    ? "text-cream/85 hover:bg-white/10"
                    : "text-fg-muted hover:bg-black/5",
              )}
            >
              <Icon className="size-4" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-3xl min-h-0 flex-1 flex-col">
        {tab === "chat" ? (
          <ChatPane
            messages={messages}
            typed={typed}
            busy={busy}
            draft={draft}
            setDraft={setDraft}
            level={level}
            setLevel={setLevel}
            voiceOn={voiceOn}
            setVoiceOn={setVoiceOn}
            mode={mode}
            listening={listening}
            scrollerRef={scrollerRef}
            onSend={(t, att) => void send(t, mode === "lesson" || mode === "daily" ? mode : "chat", undefined, att)}
            onCorrect={(q, a, feedback, index) => submitCorrection(q, a, feedback, index)}
            onLesson={(t) => void send(`درس بده درباره ${t}`, "lesson")}
            onOpenLessonSection={() => {
              setCoachesInitialView("lessons");
              setTab("coaches");
            }}
            onDaily={() => void send("یک موضوع آموزشی روزانه بگو", "daily")}
            onFact={() => void send("یک دانستنی علمی کوتاه بگو", "chat")}
            onMic={() => toggleMic("chat")}
            onLivePractice={openLivePractice}
            onNew={newChat}
            onSave={() => saveLast()}
            onVoiceCall={() => void openVoiceCall()}
            historyItems={historyItems}
            historyOpen={historyOpen}
            setHistoryOpen={setHistoryOpen}
            activeSessionId={sessionId}
            onOpenHistoryItem={openHistorySession}
            onDeleteHistoryItem={removeHistorySession}
          />
        ) : null}
        {tab === "live" ? (
          <LivePane
            messages={messages}
            typed={typed}
            busy={busy}
            draft={draft}
            setDraft={setDraft}
            level={level}
            setLevel={setLevel}
            voiceOn={voiceOn}
            setVoiceOn={setVoiceOn}
            lang={lang}
            setLang={setLang}
            listening={listening}
            scrollerRef={scrollerRef}
            onSend={(t) => void send(t, "live", lang)}
            onScenario={(p) => void send(p, "live", lang)}
            onMic={() => toggleMic("live")}
            onNew={newChat}
            onSave={() => saveLast()}
            onVoiceCall={() => void openVoiceCall()}
          />
        ) : null}
        {tab === "coaches" ? (
          <CoachesPane
            initialView={coachesInitialView}
            activeId={assistantId}
            onSelect={(a) => setAssistantId(a.id)}
            onStart={(a) => {
              setAssistantId(a.id);
              setTab("chat");
              setMode("chat");
              void send(a.starter || `سلام، من می‌خواهم با مربی ${a.label} کار کنم.`, "chat", undefined, undefined, a.id);
            }}
            onAskLesson={(prompt) => {
              setTab("chat");
              setMode("lesson");
              void send(prompt, "lesson");
            }}
          />
        ) : null}
        {tab === "quiz" ? <QuizPane level={level} setMood={setMood} /> : null}
        {tab === "vault" ? <VaultPane /> : null}
        {tab === "account" ? <AccountPane /> : null}
      </main>

      {voiceCall ? (
        <PouyaVoiceCall
          phase={voicePhase}
          muted={callMuted}
          draft={draft}
          setDraft={setDraft}
          lastUser={[...messages].reverse().find((m) => m.role === "user")?.content}
          lastAssistant={[...messages].reverse().find((m) => m.role === "assistant")?.content}
          onClose={closeVoiceCall}
          onToggleMute={toggleCallMute}
          onSendText={(t) => void sendVoice(t)}
        />
      ) : null}
    </div>
  );
}
