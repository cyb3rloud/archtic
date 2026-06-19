import { useState, useRef, useEffect } from "react";
import { AppUser, CADCanvasState } from "./types";
import PinterestBoard from "./components/PinterestBoard";
import NetworkDashboard from "./components/NetworkDashboard";
import CADCanvas from "./components/CADCanvas";
import LiveChat from "./components/LiveChat";
import {
  Compass,
  Briefcase,
  Layers,
  Sparkles,
  User,
  Hammer,
  HelpCircle,
  Menu,
  X,
  FileCode,
  Smartphone
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [activeTab, setActiveTab] = useState<"showcase" | "network" | "cad">("showcase");
  
  // Simulated Logged in user context
  const [currentUser, setCurrentUser] = useState<AppUser>({
    id: "user-active",
    name: "Alex Mercer, AIA",
    role: "architect",
    specialty: "Sustainable Systems Engineering",
    avatarColor: "#0f766e"
  });

  const [activeCadRoom, setActiveCadRoom] = useState<string>("freeform");
  const [tempPreloadedCadState, setTempPreloadedCadState] = useState<CADCanvasState | null>(null);

  // Connection health helper for nested chat
  const [activeSocket, setActiveSocket] = useState<WebSocket | null>(null);

  // Set up profile presets to let user easily test full bidirectional architect and client experiences
  const profilePresets: AppUser[] = [
    {
      id: "user-active",
      name: "Alex Mercer, AIA",
      role: "architect",
      specialty: "Eco-Integration & Sustainable Steel Systems",
      avatarColor: "#0f766e"
    },
    {
      id: "client-nps",
      name: "NPS Director (Client)",
      role: "client",
      avatarColor: "#b45309"
    }
  ];

  const handlePresetChange = (preset: AppUser) => {
    setCurrentUser(preset);
    // Reload active session
    if (activeSocket) {
      activeSocket.close();
    }
  };

  const handleLaunchProposalInCadRoom = (projectId: string, initialCadState?: CADCanvasState) => {
    setActiveCadRoom(projectId);
    if (initialCadState) {
      setTempPreloadedCadState(initialCadState);
    } else {
      setTempPreloadedCadState(null);
    }
    setActiveTab("cad");
  };

  const handleLocalBroadcasterRef = (textMsg: string) => {
    // Parent simulated text trigger
    console.log("Broadcaster: ", textMsg);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans" id="app-wrapper">
      
      {/* HEADER BAR */}
      <header className="sticky top-0 bg-white/80 backdrop-blur-md z-40 border-b border-slate-100" id="master-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between">
          
          {/* Brand logo */}
          <div className="flex items-center gap-2.5">
            <span className="h-7 w-7 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-black text-sm shadow-md shadow-emerald-200">
              A
            </span>
            <div className="flex flex-col">
              <span className="text-xs font-black tracking-wider text-slate-900 uppercase">ArchHub Network</span>
              <span className="text-[8px] font-bold text-slate-400 -mt-0.5 tracking-widest">COLLABORATIVE DESIGN SUITE</span>
            </div>
          </div>

          {/* Core Tab Navigation */}
          <nav className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50" id="main-nav-toggles">
            <button
              onClick={() => setActiveTab("showcase")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "showcase"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Inspo Pinboard</span>
            </button>
            <button
              onClick={() => setActiveTab("network")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "network"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>Commission Council</span>
            </button>
            <button
              onClick={() => {
                setActiveTab("cad");
                setActiveCadRoom("freeform");
                setTempPreloadedCadState(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "cad"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Live CAD Sandbox</span>
            </button>
          </nav>

          {/* User Profile switch preset widget for interactive demo tests */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-150 rounded-xl px-2.5 py-1" id="preset-switcher">
            <div className="flex flex-col text-right">
              <span className="text-[9px] text-slate-400 font-extrabold uppercase">Testing Role</span>
              <span className="text-[10px] font-bold text-slate-700 -mt-0.5">{currentUser.name}</span>
            </div>
            <select
              className="bg-transparent border-none text-[10px] font-bold text-emerald-700 cursor-pointer focus:outline-none"
              value={currentUser.id}
              onChange={e => {
                const found = profilePresets.find(p => p.id === e.target.value);
                if (found) handlePresetChange(found);
              }}
            >
              <option value="user-active">Architect Mock</option>
              <option value="client-nps">Client Mock</option>
            </select>
          </div>

        </div>
      </header>

      {/* BODY WRAPPER */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6" id="master-contents">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === "showcase" && (
              <PinterestBoard currentUser={currentUser} />
            )}

            {activeTab === "network" && (
              <NetworkDashboard
                currentUser={currentUser}
                onJoinCadRoom={handleLaunchProposalInCadRoom}
              />
            )}

            {activeTab === "cad" && (
              <div className="space-y-6">
                
                {/* CAD Banner informing context */}
                <div className="bg-white border border-slate-100 p-5 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
                  <div className="space-y-1">
                    <h2 className="text-lg font-extrabold tracking-tight text-slate-800 flex items-center gap-1.5">
                      <Layers className="h-5 w-5 text-emerald-600" />
                      <span>Co-Design CAD Studio Sheet</span>
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                      {activeCadRoom === "freeform" 
                        ? "Freeform sketching Sandbox. Add architectural walls, hinged doors, and furniture items onto the coordinate vector canvas."
                        : `Drafting Proposal Blueprint layout for commission ID: [${activeCadRoom.toUpperCase()}]. Modifications persist live.`
                      }
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Cad room:</span>
                    <select
                      className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-bold focus:outline-none focus:border-emerald-500"
                      value={activeCadRoom}
                      onChange={e => {
                        setActiveCadRoom(e.target.value);
                        setTempPreloadedCadState(null);
                      }}
                    >
                      <option value="freeform">Freeform Drafting Sheet</option>
                      <option value="project-1">Visitor Lodge Siteplan</option>
                      <option value="project-2">Warehouse Loft Concept</option>
                    </select>
                  </div>
                </div>

                {/* Subsystem grid pairing Canvas block with its Live Chat companion */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <CADCanvas
                      roomId={activeCadRoom}
                      currentUser={currentUser}
                      onSendMessage={handleLocalBroadcasterRef}
                      overrideInitialState={tempPreloadedCadState}
                    />
                  </div>
                  <div>
                    <LiveChat
                      roomId={activeCadRoom}
                      currentUser={currentUser}
                      wsInstance={activeSocket}
                    />
                  </div>
                </div>

              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* HUMBLE OUTCOME FOOTER */}
      <footer className="bg-slate-900 text-slate-400 py-6 border-t border-slate-800 text-center text-xs font-semibold" id="master-footer">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 ArchHub. Engineered with HTML5 vectors, reactive WebSockets and Gemini models.</p>
          <div className="flex items-center gap-4 text-[10px] uppercase font-bold tracking-wider">
            <span>Enterprise CAD Standard</span>
            <span className="text-emerald-500">Zero Trust Secured</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
