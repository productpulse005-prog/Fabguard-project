import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Headphones,
  MessageCircle,
  Phone,
  Send,
  ShieldAlert,
  Ticket,
  X,
} from 'lucide-react';
import { api, type CatalogResponse } from '../api';

interface SupportAndAiDockProps {
  catalog: CatalogResponse;
  isCustomerSignedIn: boolean;
  hidden?: boolean;
  onOpenInAppSupport: () => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const QUICK_PROMPTS = [
  'What services are active in Baner?',
  'How do visit charges and quotes work?',
  'How does Appliance Health history work?',
  'Basic Split AC upkeep checklist',
];

export const SupportAndAiDock: React.FC<SupportAndAiDockProps> = ({
  catalog,
  isCustomerSignedIn,
  hidden = false,
  onOpenInAppSupport,
}) => {
  const [activePanel, setActivePanel] = useState<'none' | 'ai' | 'support'>('none');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: isCustomerSignedIn
        ? 'Namaste! I am the FABGUARD 2.0 Assistant. Ask me about live service availability, transparent pricing rules, Family-Assisted bookings, or your saved Appliance Health history.'
        : 'Namaste! I am the FABGUARD 2.0 Assistant. Ask me about local service availability, visit charges, Appliance Health tracking, or general home upkeep.',
    },
  ]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activePanel === 'ai' && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, activePanel, loading]);

  if (hidden) return null;

  const rawSupportNumber = (catalog.settings.whatsappSupportNumber || '').trim();
  const supportDigits = rawSupportNumber.replace(/\D/g, '');
  const phoneHref = rawSupportNumber ? `tel:${rawSupportNumber.replace(/[^\d+]/g, '')}` : '';
  const whatsappHref = supportDigits
    ? `https://wa.me/${supportDigits}?text=${encodeURIComponent(
        'Hello FABGUARD 2.0 Customer Support, I would like assistance.',
      )}`
    : '';

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;
    setAiError('');
    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setDraft('');
    setLoading(true);
    try {
      const apiHistory = nextHistory.filter(
        (m, idx) => !(idx === 0 && m.role === 'assistant'),
      );
      const res = await api.askAiAssistant(apiHistory);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to reach FABGUARD AI right now. Please use Human Customer Support.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-30 flex flex-col items-end gap-2.5 max-w-[calc(100vw-2rem)]">
      {/* AI ASSISTANT DRAWER */}
      {activePanel === 'ai' && (
        <section
          aria-label="FABGUARD AI Assistant"
          className="w-[calc(100vw-2rem)] sm:w-[390px] max-h-[75vh] bg-white border border-[#C4EBE9] rounded-xl shadow-xl flex flex-col overflow-hidden"
        >
          <div className="h-1 w-full fg-brand-gradient shrink-0" />
          <div className="px-4 py-3 bg-[#EDF9F8] border-b border-[#C4EBE9] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#13315C] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#13315C] truncate">FABGUARD 2.0 Assistant</h2>
                <p className="text-[11px] text-slate-600 truncate">
                  {isCustomerSignedIn
                    ? 'Catalog Q&A · Signed-in Appliance Context'
                    : 'Catalog Q&A · Transparent Guidance'}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close FABGUARD AI Assistant"
              onClick={() => setActivePanel('none')}
              className="p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:bg-white rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7FAFC]">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#13315C] text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-500">
                  Checking FABGUARD guidance...
                </div>
              </div>
            )}

            {aiError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>AI Assistant Unavailable</span>
                </p>
                <p>{aiError}</p>
              </div>
            )}
          </div>

          {/* Quick prompts */}
          <div className="px-3 py-2 bg-white border-t border-slate-100 flex flex-wrap gap-1.5 shrink-0">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => sendPrompt(q)}
                className="px-2.5 py-1 text-[11px] font-medium bg-[#EDF9F8] hover:bg-[#C4EBE9]/60 text-[#13315C] border border-[#C4EBE9] rounded-md cursor-pointer disabled:opacity-50 text-left"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input + Scope Notice */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(draft);
            }}
            className="p-3 bg-white border-t border-slate-200 space-y-2 shrink-0"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about services, charges, or appliance care..."
                className="flex-1 min-h-[40px] px-3 py-2 bg-[#F7FAFC] border border-slate-300 rounded-lg text-xs text-[#13315C]"
              />
              <button
                type="submit"
                disabled={loading || !draft.trim()}
                aria-label="Send message to FABGUARD AI"
                className="px-3.5 min-h-[40px] fg-btn-primary rounded-lg inline-flex items-center justify-center disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Guidance &amp; catalog Q&amp;A only · Cannot confirm bookings or dispatch technicians. For urgent help, switch to{' '}
              <button
                type="button"
                onClick={() => setActivePanel('support')}
                className="text-[#3E6DB3] font-semibold hover:underline cursor-pointer"
              >
                Customer Support
              </button>
              .
            </p>
          </form>
        </section>
      )}

      {/* SEPARATE HUMAN CUSTOMER SUPPORT POPOVER */}
      {activePanel === 'support' && (
        <section
          aria-label="FABGUARD Human Customer Support"
          className="w-[calc(100vw-2rem)] sm:w-[340px] bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
        >
          <div className="h-1 w-full bg-[#13315C]" />
          <div className="px-4 py-3 bg-[#F7FAFC] border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#13315C] text-white flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#13315C]">Human Customer Support</h2>
                <p className="text-[11px] text-slate-600">Direct help desk &amp; escalation</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close Customer Support"
              onClick={() => setActivePanel('none')}
              className="p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-2.5 text-xs">
            <p className="text-slate-600 leading-relaxed">
              Reach our operations team directly for booking changes, quotation reviews, or service complaints.
            </p>

            <button
              type="button"
              onClick={() => {
                setActivePanel('none');
                onOpenInAppSupport();
              }}
              className="w-full min-h-[42px] px-3.5 py-2.5 fg-btn-primary text-xs font-semibold rounded-lg flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Ticket className="w-4 h-4 shrink-0" />
                <span>In-App Support &amp; Complaints</span>
              </span>
              <span className="text-[11px] opacity-90">Open Desk</span>
            </button>

            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>WhatsApp Support</span>
                </span>
                <span className="font-mono-tabular text-[11px]">{rawSupportNumber}</span>
              </a>
            )}

            {phoneHref && (
              <a
                href={phoneHref}
                className="w-full min-h-[42px] px-3.5 py-2.5 bg-white hover:bg-[#EDF9F8] border border-slate-300 text-[#13315C] text-xs font-semibold rounded-lg flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <Phone className="w-4 h-4 shrink-0 text-[#3E6DB3]" />
                  <span>Customer Calling &amp; Complaints</span>
                </span>
                <span className="font-mono-tabular text-[11px]">{rawSupportNumber}</span>
              </a>
            )}
          </div>
        </section>
      )}

      {/* DUAL FLOATING LAUNCHER BUTTONS */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setActivePanel((cur) => (cur === 'support' ? 'none' : 'support'))}
          aria-expanded={activePanel === 'support'}
          className="px-3.5 py-2.5 min-h-[42px] bg-[#13315C] hover:bg-[#3E6DB3] text-white text-xs font-semibold rounded-lg shadow-lg border border-white/15 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Headphones className="w-4 h-4 shrink-0" />
          <span>Customer Support</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePanel((cur) => (cur === 'ai' ? 'none' : 'ai'))}
          aria-expanded={activePanel === 'ai'}
          className="px-3.5 py-2.5 min-h-[42px] fg-btn-primary text-xs font-semibold rounded-lg shadow-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Bot className="w-4 h-4 shrink-0" />
          <span>Ask FABGUARD AI</span>
        </button>
      </div>
    </div>
  );
};
