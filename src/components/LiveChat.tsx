import React, { useState, useEffect, useRef } from "react";
import { ChatMessage, AppUser } from "../types";
import { MessageSquare, Send, Bell, UserCircle } from "lucide-react";
import { motion } from "motion/react";

interface LiveChatProps {
  roomId: string;
  currentUser: AppUser;
  // Let parent handle broadcasting so we only listen to socket updates
  wsInstance: WebSocket | null;
}

export default function LiveChat({ roomId, currentUser, wsInstance }: LiveChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const fetchChatLogs = async () => {
    try {
      const res = await fetch(`/api/chats/${roomId}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (err) {
      console.error("Failed fetching chat logs:", err);
    }
  };

  useEffect(() => {
    fetchChatLogs();
  }, [roomId]);

  // Hook into WebSocket updates
  useEffect(() => {
    if (!wsInstance) return;

    const handleSocketMessage = (event: MessageEvent) => {
      try {
        const pack = JSON.parse(event.data);
        if (pack.type === "chat-reply" && pack.data && pack.data.roomId === roomId) {
          // Idempotent guard to prevent duplicate messages
          setMessages(prev => {
            if (prev.some(m => m.id === pack.data.id)) return prev;
            return [...prev, pack.data];
          });
        }
      } catch (e) {
        console.error("Socket chat loader error:", e);
      }
    };

    wsInstance.addEventListener("message", handleSocketMessage);
    return () => {
      wsInstance.removeEventListener("message", handleSocketMessage);
    };
  }, [wsInstance, roomId]);

  // Scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
      wsInstance.send(JSON.stringify({
        type: "chat-message",
        roomId,
        userId: currentUser.id,
        name: currentUser.name,
        color: currentUser.avatarColor,
        data: {
          message: inputText,
          senderRole: currentUser.role
        }
      }));

      // Optimistically append message locally for responsive feedback
      const localMsg: ChatMessage = {
        id: `chat-msg-opt-${Date.now()}`,
        roomId,
        senderId: currentUser.id,
        senderName: `${currentUser.name} (You)`,
        senderRole: currentUser.role,
        message: inputText,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, localMsg]);
      setInputText("");
    } else {
      alert("Real-time network sync is temporarily loading...");
    }
  };

  return (
    <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-sm h-[560px] flex flex-col justify-between space-y-4" id="live-chat-panel">
      {/* Mini Title bar */}
      <div className="flex items-center justify-between border-b border-slate-50 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-600" />
          <h3 className="text-xs font-extrabold uppercase tracking-widest text-slate-700">Design Chat channel</h3>
        </div>
        <span className="text-[10px] bg-slate-50 font-bold px-2 py-0.5 rounded text-emerald-600 flex items-center gap-1">
          <span className="h-1.5 w-1.5 bg-teal-500 rounded-full animate-ping" />
          <span>Active Feed</span>
        </span>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 scrollbar-none" id="chat-messages-container">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 italic font-medium">
            <Bell className="h-6 w-6 text-slate-300 mb-2 animate-bounce" />
            <p className="text-xs">Chat is silent. Introduce yourself or collaborate on design details above!</p>
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.senderId === currentUser.id;
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-1 max-w-[90%] ${isMe ? "ml-auto items-end" : "mr-auto items-start"}`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                  <UserCircle className="h-3.5 w-3.5" style={{ color: isMe ? currentUser.avatarColor : "#0f766e" }} />
                  <span>{msg.senderName}</span>
                  <span className="text-[8px] bg-slate-100 px-1 py-0.2 rounded text-slate-500">
                    {msg.senderRole}
                  </span>
                </div>
                <div
                  className={`p-3 rounded-2xl text-xs leading-relaxed font-semibold ${
                    isMe
                      ? "bg-slate-900 text-white rounded-tr-none"
                      : "bg-slate-50 text-slate-700 border border-slate-100 rounded-tl-none"
                  }`}
                >
                  {msg.message}
                </div>
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Chat Form */}
      <form onSubmit={handleSend} className="flex gap-2 pt-3 border-t border-slate-50">
        <input
          type="text"
          placeholder="Type design message..."
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500 hover:bg-slate-50 transition-colors"
          value={inputText}
          onChange={e => setInputText(e.target.value)}
        />
        <button
          type="submit"
          className="bg-slate-900 hover:bg-emerald-600 text-white font-bold p-2.5 rounded-xl transition-all"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
