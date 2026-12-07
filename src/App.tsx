import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Play,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import ryzeBotRaw from '../ryze_bot.py?raw';

type TabKey = 'code' | 'config' | 'simulator' | 'setup';

interface TelegramChannelItem {
  id: string;
  chatId: string;
  url: string;
  title: string;
}

interface YouTubeChannelItem {
  id: string;
  handle: string;
  url: string;
  title: string;
}

const DEFAULT_TG_CHANNELS: TelegramChannelItem[] = [
  {
    id: 'tg-1',
    chatId: '@itsmeratul',
    url: 'https://t.me/itsmeratul',
    title: 'ItsMeRatul',
  },
  {
    id: 'tg-2',
    chatId: '@allonebd',
    url: 'https://t.me/allonebd',
    title: 'AllOne BD',
  },
];

const DEFAULT_YT_CHANNELS: YouTubeChannelItem[] = [
  {
    id: 'yt-1',
    handle: 'itsmeratulfti',
    url: 'https://youtube.com/@itsmeratulfti',
    title: 'ItsMeRatul FTI (YouTube)',
  },
];

const SECTION_MARKERS = [
  { label: 'REQUIRED_CHANNELS', query: 'REQUIRED_CHANNELS = [' },
  { label: 'check_user_channel_membership', query: 'def check_user_channel_membership' },
  { label: 'build_force_sub_prompt', query: 'def build_force_sub_prompt' },
  { label: 'verify_force_sub', query: 'elif data == "verify_force_sub":' },
  { label: 'handle_youtube_screenshot_proof', query: 'def handle_youtube_screenshot_proof' },
  { label: 'admin_revokeyt_', query: 'elif data.startswith("admin_revokeyt_"):' },
];

function escapePyString(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function buildChannelsBlock(
  tgChannels: TelegramChannelItem[],
  ytChannels: YouTubeChannelItem[],
): string {
  const tgEntries = tgChannels
    .map(
      (ch) =>
        `    {\n        "chat_id": "${escapePyString(ch.chatId.trim())}",\n        "url": "${escapePyString(ch.url.trim())}",\n        "title": "${escapePyString(ch.title.trim())}",\n    },`,
    )
    .join('\n');

  const ytEntries = ytChannels
    .map(
      (yt) =>
        `    {\n        "id": "${escapePyString(yt.handle.trim())}",\n        "url": "${escapePyString(yt.url.trim())}",\n        "title": "${escapePyString(yt.title.trim())}",\n    },`,
    )
    .join('\n');

  return `REQUIRED_CHANNELS = [\n${tgEntries}\n]\nREQUIRED_YOUTUBE_CHANNELS = [\n${ytEntries}\n]`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('code');
  const [tgChannels, setTgChannels] = useState<TelegramChannelItem[]>(DEFAULT_TG_CHANNELS);
  const [ytChannels, setYtChannels] = useState<YouTubeChannelItem[]>(DEFAULT_YT_CHANNELS);

  const [newTgChatId, setNewTgChatId] = useState('');
  const [newTgTitle, setNewTgTitle] = useState('');
  const [newYtUrl, setNewYtUrl] = useState('');
  const [newYtTitle, setNewYtTitle] = useState('');

  const [searchQuery, setSearchQuery] = useState('REQUIRED_CHANNELS');
  const [copiedKey, setCopiedKey] = useState<'full' | 'snippet' | null>(null);

  // Simulator state
  const [simLang, setSimLang] = useState<'bn' | 'en'>('bn');
  const [simJoinedMap, setSimJoinedMap] = useState<Record<string, boolean>>({});
  const [simYtPhotoSent, setSimYtPhotoSent] = useState(false);
  const [simCommand, setSimCommand] = useState('/start');
  const [simOutput, setSimOutput] = useState<{
    unlocked: boolean;
    alert?: string;
    message: string;
  }>({
    unlocked: false,
    message:
      '🔒 চ্যানেল ভেরিফিকেশন প্রয়োজন\nবটটি ব্যবহার করতে নিচের ৩টি অফিশিয়াল চ্যানেলে (টেলিগ্রাম ও ইউটিউব) জয়েন ও সাবস্ক্রাইব করুন:\n\n📸 ইউটিউব প্রমাণ আবশ্যক: নিচের ইউটিউব চ্যানেলটি সাবস্ক্রাইব করে তার একটি স্ক্রিনশট (ছবি) সরাসরি এই বটে পাঠান। বটে ছবি না দেওয়া পর্যন্ত ভেরিফিকেশন সম্পন্ন হবে না!',
  });

  const generatedBlock = useMemo(
    () => buildChannelsBlock(tgChannels, ytChannels),
    [tgChannels, ytChannels],
  );

  const fullCode = useMemo(() => {
    const startToken = 'REQUIRED_CHANNELS = [';
    const endToken = 'FORCE_SUB_CACHE_TTL = 60';
    const startIdx = ryzeBotRaw.indexOf(startToken);
    const endIdx = ryzeBotRaw.indexOf(endToken);
    if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
      return ryzeBotRaw;
    }
    return `${ryzeBotRaw.slice(0, startIdx)}${generatedBlock}\n${ryzeBotRaw.slice(endIdx)}`;
  }, [generatedBlock]);

  const codeLines = useMemo(() => fullCode.split('\n'), [fullCode]);

  const matchedLineNumbers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const matches: number[] = [];
    for (let i = 0; i < codeLines.length; i++) {
      if (codeLines[i].toLowerCase().includes(q)) {
        matches.push(i + 1);
      }
    }
    return matches;
  }, [codeLines, searchQuery]);

  const snippetLines = useMemo(() => {
    const firstMatch = matchedLineNumbers[0];
    if (!firstMatch) {
      return codeLines.slice(0, 120).map((text, idx) => ({ num: idx + 1, text }));
    }
    const start = Math.max(0, firstMatch - 12);
    const end = Math.min(codeLines.length, firstMatch + 130);
    return codeLines.slice(start, end).map((text, idx) => ({ num: start + idx + 1, text }));
  }, [codeLines, matchedLineNumbers]);

  const handleCopy = async (text: string, key: 'full' | 'snippet') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleDownload = () => {
    const blob = new Blob([fullCode], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ryze_bot.py';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const addTelegramChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const rawId = newTgChatId.trim();
    if (!rawId) return;
    const normalizedHandle = rawId.startsWith('https://t.me/')
      ? `@${rawId.replace('https://t.me/', '').replace(/\/+$/, '')}`
      : rawId.startsWith('@') || rawId.startsWith('-100')
        ? rawId
        : `@${rawId}`;
    const url = normalizedHandle.startsWith('@')
      ? `https://t.me/${normalizedHandle.slice(1)}`
      : rawId.startsWith('http')
        ? rawId
        : `https://t.me/${normalizedHandle}`;
    const title = newTgTitle.trim() || normalizedHandle.replace('@', '');
    setTgChannels((prev) => [
      ...prev,
      { id: `tg-${Date.now()}`, chatId: normalizedHandle, url, title },
    ]);
    setNewTgChatId('');
    setNewTgTitle('');
  };

  const addYouTubeChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = newYtUrl.trim();
    if (!rawUrl) return;
    const url = rawUrl.startsWith('http') ? rawUrl : `https://youtube.com/${rawUrl.startsWith('@') ? rawUrl : `@${rawUrl}`}`;
    const handle = url.split('/').filter(Boolean).pop()?.replace('@', '') || 'channel';
    const title = newYtTitle.trim() || `${handle} (YouTube)`;
    setYtChannels((prev) => [
      ...prev,
      { id: `yt-${Date.now()}`, handle, url, title },
    ]);
    setNewYtUrl('');
    setNewYtTitle('');
  };

  const getUnlockedMessage = (cmd: string, lang: 'bn' | 'en') => {
    if (cmd === '/claim') {
      return lang === 'bn'
        ? '🎁 ডেইলি চেক-ইন ও স্পিন রিওয়ার্ড চেক করা হচ্ছে... (+150,000 Coins)'
        : '🎁 Checking daily check-in, streak & spin rewards... (+150,000 Coins)';
    }
    if (cmd === '/balance') {
      return lang === 'bn'
        ? '📊 অ্যাকাউন্ট ব্যালেন্স ও ডাটা: 165,000 Coins · 5.20 GB · Auto-Claim চালু'
        : '📊 Account Balance & Usage: 165,000 Coins · 5.20 GB · Auto-Claim Active';
    }
    return lang === 'bn'
      ? '🤖 RYZE অটোমেশন হাব আনলক হয়েছে! এখন /login, /claim, /balance সব কমান্ড কাজ করবে।'
      : '🤖 RYZE Automation Hub unlocked! All commands (/login, /claim, /balance) are now active.';
  };

  const runSimulatorCheck = (cmd: string, verifyClick = false, overrideYtPhoto?: boolean) => {
    setSimCommand(cmd);
    const hasYtPhoto = overrideYtPhoto ?? simYtPhotoSent;
    const missingTg = tgChannels.filter((c) => !simJoinedMap[c.id]);
    const ytMissing = ytChannels.length > 0 && !hasYtPhoto;
    const allOk = missingTg.length === 0 && !ytMissing;

    if (allOk) {
      setSimOutput({
        unlocked: true,
        alert: verifyClick
          ? simLang === 'bn'
            ? '✅ ভেরিফাই সফল! স্বাগতম!'
            : '✅ Verified! Welcome!'
          : undefined,
        message: getUnlockedMessage(cmd, simLang),
      });
      return;
    }

    const totalReq = tgChannels.length + ytChannels.length;
    const ytPromptNote = ytMissing
      ? simLang === 'bn'
        ? '\n\n📸 ইউটিউব প্রমাণ আবশ্যক: নিচের ইউটিউব চ্যানেলটি সাবস্ক্রাইব করে তার একটি স্ক্রিনশট (ছবি) সরাসরি এই বটে পাঠান। বটে ছবি না দেওয়া পর্যন্ত ভেরিফিকেশন সম্পন্ন হবে না এবং বট ব্যবহার করা যাবে না!'
        : '\n\n📸 YouTube Proof Required: Subscribe to our YouTube channel below and send a screenshot photo directly in this chat. Verification will NOT complete and the bot will stay locked until you send the photo.'
      : '';

    let alertText: string | undefined;
    if (verifyClick) {
      if (ytMissing && missingTg.length > 0) {
        const names = missingTg.map((c) => c.title).join(', ');
        alertText =
          simLang === 'bn'
            ? `❌ ${names} এ জয়েন করুন এবং ইউটিউব সাবস্ক্রাইবের ছবি (Screenshot) বটে পাঠান!`
            : `❌ Join ${names} AND send your YouTube subscribe screenshot photo in this chat!`;
      } else if (ytMissing) {
        alertText =
          simLang === 'bn'
            ? '📸 ইউটিউব সাবস্ক্রাইব করে বটে একটি ছবি (Screenshot) পাঠান! ছবি না দিলে ভেরিফিকেশন সম্পন্ন হবে না।'
            : '📸 Please subscribe to YouTube and send a screenshot photo in this chat first! Verification stays locked until you send a photo.';
      } else {
        const names = missingTg.map((c) => c.title).join(', ');
        alertText =
          simLang === 'bn'
            ? `❌ এখনো জয়েন করেননি: ${names}`
            : `❌ Still not joined: ${names}`;
      }
    }

    setSimOutput({
      unlocked: false,
      alert: alertText,
      message:
        (simLang === 'bn'
          ? `🔒 চ্যানেল ভেরিফিকেশন প্রয়োজন\nবটটি ব্যবহার করতে নিচের ${totalReq}টি অফিশিয়াল চ্যানেলে (টেলিগ্রাম ও ইউটিউব) জয়েন ও সাবস্ক্রাইব করুন:`
          : `🔒 Channel Verification Required\nTo use this bot, please join all ${totalReq} official channels (Telegram & YouTube) below:`) +
        ytPromptNote,
    });
  };

  const simulateSendScreenshot = () => {
    setSimYtPhotoSent(true);
    setSimCommand('📸 [Photo]');
    const missingTg = tgChannels.filter((c) => !simJoinedMap[c.id]);
    if (missingTg.length === 0) {
      setSimOutput({
        unlocked: true,
        alert:
          simLang === 'bn'
            ? '📸 স্ক্রিনশট ADMIN_ID এ ফরওয়ার্ড হয়েছে এবং বট আনলক হয়েছে!'
            : '📸 Screenshot forwarded to ADMIN_ID & bot unlocked!',
        message:
          (simLang === 'bn'
            ? '✅ স্ক্রিনশট ভেরিফাই সম্পন্ন! স্বাগতম!\n\n'
            : '✅ Screenshot Verified! Welcome!\n\n') + getUnlockedMessage('/start', simLang),
      });
    } else {
      setSimOutput({
        unlocked: false,
        alert:
          simLang === 'bn'
            ? '📸 ইউটিউব স্ক্রিনশট গ্রহণ করা হয়েছে! বাকি টেলিগ্রাম চ্যানেলগুলোতে জয়েন করুন।'
            : '📸 YouTube screenshot accepted! Now join remaining Telegram channel(s).',
        message:
          simLang === 'bn'
            ? '📸 ইউটিউব সাবস্ক্রাইবের ছবি পাওয়া গেছে!\nএখন নিচের বাকি টেলিগ্রাম চ্যানেলগুলোতে জয়েন করে "জয়েন করেছি (ভেরিফাই)" বাটনে চাপ দিন:'
            : '📸 YouTube screenshot received!\nNow please join the remaining Telegram channel(s) below and tap "Verify Joined":',
      });
    }
  };

  const simulateRejectScreenshot = () => {
    setSimYtPhotoSent(false);
    setSimCommand('🚫 Admin Reject');
    setSimOutput({
      unlocked: false,
      alert:
        simLang === 'bn'
          ? '🚫 অ্যাডমিন স্ক্রিনশট বাতিল করে বট লক করেছেন!'
          : '🚫 Admin rejected screenshot & re-locked user!',
      message:
        simLang === 'bn'
          ? '🚫 অ্যাডমিন আপনার পাঠানো ইউটিউব স্ক্রিনশটটি বাতিল করেছেন।\nবট আনলক করতে সঠিকভাবে ইউটিউব চ্যানেল সাবস্ক্রাইব করে আসল স্ক্রিনশট (ছবি) পাঠান।'
          : '🚫 Your YouTube screenshot was rejected by Admin.\nPlease subscribe properly and send a real screenshot photo to unlock the bot.',
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-950 px-6 py-3.5 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            Ryze Bot Studio
          </span>
          <span className="text-slate-600" aria-hidden="true">/</span>
          <span className="text-sm text-slate-400 truncate">
            Must-Join Gate ({tgChannels.length} Telegram + {ytChannels.length} YouTube)
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleCopy(fullCode, 'full')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedKey === 'full' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'full' ? 'Copied Full Code' : 'Copy Full Code'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download ryze_bot.py</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950 p-4 flex flex-col justify-between gap-6 shrink-0">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto">
            {[
              { id: 'code' as TabKey, label: '01. Full Bot Code', icon: Code2 },
              { id: 'config' as TabKey, label: '02. Must-Join Config', icon: Settings2 },
              { id: 'simulator' as TabKey, label: '03. Gate Simulator', icon: Play },
              { id: 'setup' as TabKey, label: '04. Setup & Run', icon: Terminal },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                    active
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block border-t border-slate-800 pt-4 space-y-2 text-xs text-slate-400">
            <div className="flex items-center justify-between">
              <span>Lines</span>
              <span className="font-mono tabular-nums text-slate-200">{codeLines.length.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Telegram Gates</span>
              <span className="font-mono tabular-nums text-slate-200">{tgChannels.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>YouTube Gates</span>
              <span className="font-mono tabular-nums text-slate-200">{ytChannels.length}</span>
            </div>
          </div>
        </aside>

        {/* Viewport */}
        <main className="flex-1 p-6 lg:p-8 max-w-6xl w-full space-y-6">
          {/* Active Required Channels Summary Strip */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tgChannels.map((ch) => (
              <div
                key={ch.id}
                className="border border-slate-800 bg-slate-900 rounded-xl p-4 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs text-slate-400">Telegram Channel · Live API Check</div>
                  <div className="text-sm font-semibold text-white truncate">{ch.title}</div>
                  <div className="text-xs font-mono text-sky-400 truncate">{ch.chatId}</div>
                </div>
                <a
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
                  aria-label={`Open ${ch.title}`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
            {ytChannels.map((yt) => (
              <div
                key={yt.id}
                className="border border-slate-800 bg-slate-900 rounded-xl p-4 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs text-slate-400">YouTube Channel · Screenshot Proof Required</div>
                  <div className="text-sm font-semibold text-white truncate">{yt.title}</div>
                  <div className="text-xs font-mono text-amber-400 truncate">@{yt.handle}</div>
                </div>
                <a
                  href={yt.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
                  aria-label={`Open ${yt.title}`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </section>

          {activeTab === 'code' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-semibold text-white">Updated ryze_bot.py Source</h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Strict Must-Join enforcement on every command and callback before any bot action runs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(generatedBlock, 'snippet')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'snippet' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'snippet' ? 'Copied Channel Config' : 'Copy Channel Config'}</span>
                </button>
              </div>

              {/* Search & Jump Controls */}
              <div className="border border-slate-800 bg-slate-900 rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Jump to symbol or text (e.g., REQUIRED_CHANNELS, verify_force_sub)..."
                      className="w-full pl-9 pr-4 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {matchedLineNumbers.length} match(es)
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SECTION_MARKERS.map((sec) => (
                    <button
                      key={sec.label}
                      type="button"
                      onClick={() => setSearchQuery(sec.query)}
                      className={`px-2.5 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        searchQuery === sec.query
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {sec.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Code Viewer */}
              <div className="border border-slate-800 bg-slate-950 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900 flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono">ryze_bot.py · Lines {snippetLines[0]?.num ?? 1}–{snippetLines[snippetLines.length - 1]?.num ?? 1} of {codeLines.length}</span>
                  <span>Python 3 · pyTelegramBotAPI</span>
                </div>
                <div className="overflow-x-auto max-h-[540px] overflow-y-auto p-4 text-xs leading-6 font-mono">
                  {snippetLines.map((line) => {
                    const isMatch =
                      searchQuery.trim().length > 0 &&
                      line.text.toLowerCase().includes(searchQuery.trim().toLowerCase());
                    return (
                      <div
                        key={line.num}
                        className={`flex gap-4 px-2 rounded ${isMatch ? 'bg-sky-500/15 text-sky-100' : 'text-slate-300'}`}
                      >
                        <span className="w-12 text-right select-none text-slate-600 tabular-nums shrink-0">
                          {line.num}
                        </span>
                        <span className="whitespace-pre">{line.text || ' '}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'config' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-xl font-semibold text-white">Must-Join Channel Configuration</h1>
                <p className="text-sm text-slate-400 mt-1">
                  Changes made here update the generated <code className="text-sky-400">ryze_bot.py</code> download and copy buffer immediately.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Telegram Channels Editor */}
                <div className="border border-slate-800 bg-slate-900 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white">Telegram Channels (bot.get_chat_member)</h2>
                    <span className="text-xs font-mono tabular-nums text-slate-400">{tgChannels.length} active</span>
                  </div>

                  <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950">
                    {tgChannels.map((ch) => (
                      <div key={ch.id} className="p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{ch.title}</div>
                          <div className="text-xs font-mono text-slate-400 truncate">
                            {ch.chatId} · {ch.url}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTgChannels((prev) => prev.filter((item) => item.id !== ch.id))}
                          className="p-2 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                          aria-label={`Remove ${ch.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={addTelegramChannel} className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={newTgChatId}
                        onChange={(e) => setNewTgChatId(e.target.value)}
                        placeholder="@username or -100123..."
                        className="px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                      />
                      <input
                        type="text"
                        value={newTgTitle}
                        onChange={(e) => setNewTgTitle(e.target.value)}
                        placeholder="Button Title"
                        className="px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-950 hover:bg-white transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Telegram Channel</span>
                    </button>
                  </form>
                </div>

                {/* YouTube Channels Editor */}
                <div className="border border-slate-800 bg-slate-900 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white">YouTube Channels (Subscribe Gate)</h2>
                    <span className="text-xs font-mono tabular-nums text-slate-400">{ytChannels.length} active</span>
                  </div>

                  <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950">
                    {ytChannels.map((yt) => (
                      <div key={yt.id} className="p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{yt.title}</div>
                          <div className="text-xs font-mono text-slate-400 truncate">{yt.url}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setYtChannels((prev) => prev.filter((item) => item.id !== yt.id))}
                          className="p-2 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                          aria-label={`Remove ${yt.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={addYouTubeChannel} className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={newYtUrl}
                        onChange={(e) => setNewYtUrl(e.target.value)}
                        placeholder="https://youtube.com/@handle"
                        className="px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                      />
                      <input
                        type="text"
                        value={newYtTitle}
                        onChange={(e) => setNewYtTitle(e.target.value)}
                        placeholder="Button Title"
                        className="px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-950 hover:bg-white transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add YouTube Channel</span>
                    </button>
                  </form>
                </div>
              </div>

              {/* Generated Python Config Preview */}
              <div className="border border-slate-800 bg-slate-950 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900 flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono">Generated Configuration Block</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(generatedBlock, 'snippet')}
                    className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    {copiedKey === 'snippet' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'snippet' ? 'Copied' : 'Copy Block'}</span>
                  </button>
                </div>
                <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto leading-6">
                  {generatedBlock}
                </pre>
              </div>
            </section>
          )}

          {activeTab === 'simulator' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-semibold text-white">Interactive Force-Sub Gate Simulator</h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Test how the bot stays locked until both Telegram channels are joined AND a YouTube subscribe screenshot photo is sent.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => setSimLang('bn')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      simLang === 'bn' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Bangla
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimLang('en')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      simLang === 'en' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* User State Controls */}
                <div className="lg:col-span-5 border border-slate-800 bg-slate-900 rounded-xl p-5 space-y-5">
                  <div className="space-y-3">
                    <h2 className="text-sm font-semibold text-white">1. Simulate Telegram Membership</h2>
                    <div className="space-y-2">
                      {tgChannels.map((ch) => {
                        const joined = !!simJoinedMap[ch.id];
                        return (
                          <label
                            key={ch.id}
                            className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-800 bg-slate-950 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm text-white font-medium truncate">{ch.title}</div>
                              <div className="text-xs font-mono text-slate-400">{ch.chatId}</div>
                            </div>
                            <input
                              type="checkbox"
                              checked={joined}
                              onChange={(e) =>
                                setSimJoinedMap((prev) => ({ ...prev, [ch.id]: e.target.checked }))
                              }
                              className="w-4 h-4 accent-sky-500 cursor-pointer"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {ytChannels.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="text-sm font-semibold text-white">2. YouTube Subscribe Screenshot Proof</h2>
                      <div className="p-3 rounded-lg border border-slate-800 bg-slate-950 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm text-white font-medium truncate">{ytChannels[0].title}</div>
                            <div className="text-xs font-mono text-slate-400">
                              Status: {simYtPhotoSent ? 'Screenshot Sent' : 'No Photo Sent'}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={simulateSendScreenshot}
                            className="px-3 py-2 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Send Screenshot Photo
                          </button>
                          {simYtPhotoSent && (
                            <button
                              type="button"
                              onClick={simulateRejectScreenshot}
                              className="px-3 py-2 text-xs font-medium rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Admin Reject & Lock
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">3. Send Bot Command</h2>
                    <div className="flex flex-wrap gap-2">
                      {['/start', '/claim', '/balance', '/login'].map((cmd) => (
                        <button
                          key={cmd}
                          type="button"
                          onClick={() => runSimulatorCheck(cmd, false)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono rounded-lg border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>{cmd}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Telegram Chat Preview */}
                <div className="lg:col-span-7 border border-slate-800 bg-slate-900 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-sky-400" />
                      <span className="text-sm font-semibold text-white">Bot DM Response Preview</span>
                    </div>
                    <span className="text-xs font-mono text-slate-400">Event: {simCommand}</span>
                  </div>

                  {simOutput.alert && (
                    <div
                      className={`p-3 rounded-lg border text-xs font-medium ${
                        simOutput.unlocked
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                      }`}
                    >
                      Popup Alert: {simOutput.alert}
                    </div>
                  )}

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                    <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                      {simOutput.message}
                    </p>

                    {!simOutput.unlocked && (
                      <>
                        <div className="border border-slate-800 bg-slate-900 rounded-lg p-3 space-y-1.5 text-xs">
                          {tgChannels.map((ch) => (
                            <div key={ch.id} className="flex items-center justify-between">
                              <span className="text-slate-200 font-medium">{ch.title}</span>
                              <span className={simJoinedMap[ch.id] ? 'text-emerald-400' : 'text-rose-400'}>
                                {simJoinedMap[ch.id]
                                  ? simLang === 'bn'
                                    ? 'যুক্ত আছেন'
                                    : 'Joined'
                                  : simLang === 'bn'
                                    ? 'যুক্ত নন'
                                    : 'Not Joined'}
                              </span>
                            </div>
                          ))}
                          {ytChannels.map((yt) => (
                            <div key={yt.id} className="flex items-center justify-between">
                              <span className="text-slate-200 font-medium">{yt.title}</span>
                              <span className={simYtPhotoSent ? 'text-emerald-400' : 'text-rose-400'}>
                                {simYtPhotoSent
                                  ? simLang === 'bn'
                                    ? 'সাবস্ক্রাইব সম্পন্ন (ছবি পাওয়া গেছে)'
                                    : 'Subscribed (Screenshot Received)'
                                  : simLang === 'bn'
                                    ? 'সাবস্ক্রাইব করে ছবি পাঠাননি'
                                    : 'Screenshot Not Sent'}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2 pt-1">
                          {tgChannels.map((ch) => (
                            <a
                              key={ch.id}
                              href={ch.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full py-2 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-100 flex items-center justify-center gap-2 transition-colors"
                            >
                              <span>{ch.title}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </a>
                          ))}
                          {ytChannels.map((yt) => (
                            <a
                              key={yt.id}
                              href={yt.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full py-2 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-100 flex items-center justify-center gap-2 transition-colors"
                            >
                              <span>{yt.title}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </a>
                          ))}
                          <button
                            type="button"
                            onClick={() => runSimulatorCheck(simCommand, true)}
                            className="w-full py-2.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            {simLang === 'bn'
                              ? '✅ জয়েন করেছি (ভেরিফাই)'
                              : '✅ Verify Joined'}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'setup' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-xl font-semibold text-white">VPS Deployment & Bot Admin Checklist</h1>
                <p className="text-sm text-slate-400 mt-1">
                  Required steps before running <code className="text-sky-400">ryze_bot.py</code> 24/7 on your VPS.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-800 bg-slate-900 rounded-xl p-5 space-y-2">
                  <div className="text-xs font-mono text-sky-400">Step 01</div>
                  <h2 className="text-sm font-semibold text-white">Add Bot as Admin to Telegram Channels</h2>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Add your Telegram bot as an Administrator inside both <code className="text-slate-200">@itsmeratul</code> and <code className="text-slate-200">@allonebd</code>. Without Admin permission, Telegram blocks <code className="text-slate-200">get_chat_member</code> checks.
                  </p>
                </div>

                <div className="border border-slate-800 bg-slate-900 rounded-xl p-5 space-y-2">
                  <div className="text-xs font-mono text-sky-400">Step 02</div>
                  <h2 className="text-sm font-semibold text-white">YouTube Screenshot Photo Verification</h2>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Users stay locked until they send a photo/image screenshot of subscribing to <code className="text-slate-200">youtube.com/@itsmeratulfti</code>. Every screenshot is forwarded to <code className="text-slate-200">ADMIN_ID</code> with a <code className="text-slate-200">Reject Screenshot & Lock</code> button.
                  </p>
                </div>
              </div>

              <div className="border border-slate-800 bg-slate-950 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900 text-xs font-mono text-slate-400">
                  Ubuntu / Debian VPS Deployment (.env + systemd)
                </div>
                <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto leading-6">{`# 1. Create working folder & install dependencies on VPS
mkdir -p ~/ryze_bot && cd ~/ryze_bot
python3 -m venv venv && source venv/bin/activate
pip install pyTelegramBotAPI requests cryptography flask werkzeug python-dotenv

# 2. Create .env next to ryze_bot.py
cat << 'EOF' > .env
BOT_TOKEN="your_telegram_bot_token"
ADMIN_ID="your_numeric_telegram_user_id"
TOKEN_ENCRYPTION_KEY="$(python3 -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())')"
GAMIZE_API_KEY="your_gamize_key"
EOF

# 3. Test run directly
python3 ryze_bot.py

# 4. Run 24/7 in background with systemd (recommended)
sudo tee /etc/systemd/system/ryze-bot.service > /dev/null << 'EOF'
[Unit]
Description=Ryze Telegram Bot
After=network.target

[Service]
User=root
WorkingDirectory=/root/ryze_bot
ExecStart=/root/ryze_bot/venv/bin/python3 /root/ryze_bot/ryze_bot.py
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now ryze-bot
sudo journalctl -u ryze-bot -f`}</pre>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
