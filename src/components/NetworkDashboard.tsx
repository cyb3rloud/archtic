import React, { useState, useEffect } from "react";
import { ProjectListing, ProposalBid } from "../types";
import { Briefcase, DollarSign, Calendar, Sparkles, Send, CheckCircle2, User, PlusCircle, ArrowLeft, ArrowUpRight, Hammer } from "lucide-react";
import { motion } from "motion/react";

interface NetworkDashboardProps {
  currentUser: { name: string; id: string; role: "architect" | "client"; specialty?: string };
  onJoinCadRoom: (roomId: string, proposalDesign?: any) => void;
}

export default function NetworkDashboard({ currentUser, onJoinCadRoom }: NetworkDashboardProps) {
  const [projects, setProjects] = useState<ProjectListing[]>([]);
  const [selectedProject, setSelectedProject] = useState<ProjectListing | null>(null);
  const [proposals, setProposals] = useState<ProposalBid[]>([]);
  
  // Create Project inputs
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [projTitle, setProjTitle] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projBudget, setProjBudget] = useState("");
  const [projTimeline, setProjTimeline] = useState("");
  const [projSkills, setProjSkills] = useState("");

  // Create Bid inputs
  const [isBidding, setIsBidding] = useState(false);
  const [architectName, setArchitectName] = useState(currentUser.name);
  const [architectSpecialty, setArchitectSpecialty] = useState(currentUser.specialty || "Sustainable Architect");
  const [priceBid, setPriceBid] = useState("");
  const [timeframe, setTimeframe] = useState("");
  const [pitch, setPitch] = useState("");

  const fetchProjects = async () => {
    try {
      const res = await fetch("/api/projects");
      const data = await res.json();
      setProjects(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchProposalsForProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/projects/${projectId}/proposals`);
      const data = await res.json();
      setProposals(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleSelectProject = (project: ProjectListing) => {
    setSelectedProject(project);
    fetchProposalsForProject(project.id);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const skillsArray = projSkills.split(",").map(s => s.trim()).filter(Boolean);
    const body = {
      title: projTitle,
      description: projDesc,
      budget: projBudget,
      timeline: projTimeline,
      skills: skillsArray,
      ownerName: currentUser.name,
      ownerEmail: "client-active@example.com"
    };

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        setIsCreatingProject(false);
        setProjTitle("");
        setProjDesc("");
        setProjBudget("");
        setProjTimeline("");
        setProjSkills("");
        fetchProjects();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;

    const bidBody = {
      architectName,
      architectSpecialty,
      priceBid: `$${priceBid}`,
      timeframe,
      pitch,
      // Pass general draft layout coordinates
      cadDesign: {
        walls: [
          { id: "pw1", startX: 100, startY: 100, endX: 500, endY: 100, selected: false },
          { id: "pw2", startX: 500, startY: 100, endX: 500, endY: 400, selected: false },
          { id: "pw3", startX: 500, startY: 400, endX: 100, endY: 400, selected: false },
          { id: "pw4", startX: 100, startY: 400, endX: 100, endY: 100, selected: false }
        ],
        openings: [
          { id: "pd1", type: "door", x: 260, y: 400, size: 60, rotation: 180, label: "Bid Proposed Door" }
        ],
        furniture: [],
        labels: [
          { id: "pl1", text: "PROPOSED LIVE WORKPLACE CORE", x: 140, y: 150, color: "#0d9488" }
        ],
        dimensions: []
      }
    };

    try {
      const res = await fetch(`/api/projects/${selectedProject.id}/proposals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bidBody)
      });
      if (res.ok) {
        setIsBidding(false);
        setPriceBid("");
        setTimeframe("");
        setPitch("");
        fetchProposalsForProject(selectedProject.id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateProposalStatus = async (proposalId: string, status: "accepted" | "rejected") => {
    try {
      const res = await fetch(`/api/proposals/${proposalId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        if (selectedProject) {
          fetchProposalsForProject(selectedProject.id);
          // refresh listing
          fetchProjects();
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6" id="networking-panel">
      {/* HEADER SECTION */}
      <div className="bg-gradient-to-r from-slate-900 to-teal-950 rounded-3xl p-6 md:p-8 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6" id="networking-banner">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 bg-teal-500/10 text-teal-300 border border-teal-500/20 px-3 py-1 rounded-full text-xs font-semibold">
            <Sparkles className="h-3 w-3 animate-spin" />
            <span>Architecture Bid Council</span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">Bid Gigs & Secure Architectural Commissions</h2>
          <p className="text-slate-300 text-sm max-w-xl">
            Where landowners and enterprise clients post detailed design briefs. Pitch your rates, attach conceptual blueprints, and win high-ticket contracts.
          </p>
        </div>

        {currentUser.role === "client" && (
          <button
            onClick={() => setIsCreatingProject(true)}
            className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold px-5 py-3 rounded-xl transition-all shadow-lg shadow-emerald-500/10 active:scale-95"
          >
            <PlusCircle className="h-5 w-5" />
            <span>Post a Brief / Commission</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="dashboard-grid">
        {/* LEFT COLUMN: LISTING */}
        {!selectedProject || isCreatingProject ? (
          <div className="lg:col-span-3 space-y-4">
            {isCreatingProject ? (
              // CREATE GIG FORM
              <div className="bg-white border border-slate-100 rounded-3xl p-6 md:p-8 shadow-sm space-y-6 max-w-2xl mx-auto">
                <div className="flex items-center justify-between border-b border-light pb-4">
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-emerald-600" />
                    Write New Commision Brief
                  </h3>
                  <button
                    onClick={() => setIsCreatingProject(false)}
                    className="text-xs font-bold text-slate-400 hover:text-slate-800"
                  >
                    Back to Listings
                  </button>
                </div>
                <form onSubmit={handleCreateProject} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Project Command Title</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Modernist lakeside Eco-Center"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white"
                      value={projTitle}
                      onChange={e => setProjTitle(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Commission Brief & Specifications</label>
                    <textarea
                      required
                      rows={5}
                      placeholder="Explain spatial expectations, environmental constraints, local materials, off-grid parameters..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white"
                      value={projDesc}
                      onChange={e => setProjDesc(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Design Budget limit</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. $125,000"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white"
                        value={projBudget}
                        onChange={e => setProjBudget(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Expected Timeline</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 3 Months"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white"
                        value={projTimeline}
                        onChange={e => setProjTimeline(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Required Expertise (Comma Separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. glulam, solar vectors, interior layout, high efficiency"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white"
                      value={projSkills}
                      onChange={e => setProjSkills(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setIsCreatingProject(false)}
                      className="bg-slate-100 text-slate-700 text-sm font-semibold px-4 py-2.5 rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="bg-slate-900 border border-slate-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-emerald-600 transition-colors"
                    >
                      Post Commission
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              // ACTIVE LISTINGS GRID
              <div className="space-y-4">
                <h3 className="text-md font-bold text-slate-800 flex items-center gap-1.5">
                  <Hammer className="h-4 w-4 text-emerald-600" />
                  Live Commissions Open ({projects.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {projects.map(proj => (
                    <div
                      key={proj.id}
                      onClick={() => handleSelectProject(proj)}
                      className="bg-white border border-slate-100 hover:border-emerald-500/40 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className={`text-[10px] font-extrabold tracking-wider uppercase px-2.5 py-0.5 rounded-full border ${
                            proj.status === "open"
                              ? "bg-teal-50 text-teal-700 border-teal-100"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}>
                            ⚡ {proj.status === "open" ? "Active Open" : "Awarded"}
                          </span>
                          <span className="text-xs text-slate-400 font-medium"> Posted today</span>
                        </div>
                        <h4 className="font-bold text-slate-800 flex items-center justify-between gap-2 group-hover:text-emerald-600 transition-colors">
                          <span className="line-clamp-1">{proj.title}</span>
                          <ArrowUpRight className="h-4 w-4 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </h4>
                        <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">{proj.description}</p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
                            <DollarSign className="h-3 w-3 text-emerald-600" />
                            <span>{proj.budget}</span>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
                            <Calendar className="h-3 w-3 text-emerald-600" />
                            <span>{proj.timeline}</span>
                          </div>
                        </div>
                        <span className="text-[10px] bg-slate-50 font-bold text-slate-600 px-2 py-0.5 rounded">
                          By: {proj.ownerName}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          // EXPANDED DETAILS & BIDS VIEW
          <>
            <div className="lg:col-span-2 space-y-4">
              {/* Back Button */}
              <button
                onClick={() => setSelectedProject(null)}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-600 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to listing board</span>
              </button>

              {/* Commission Card Details */}
              <div className="bg-white border border-slate-100 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold tracking-wider bg-teal-50 text-teal-700 border border-teal-100 px-3 py-1 rounded-full uppercase">
                      {selectedProject.status === "open" ? "Open for Bids" : "Awarded"}
                    </span>
                    <span className="text-xs font-medium text-slate-400">Commission #{selectedProject.id}</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-800 tracking-tight">{selectedProject.title}</h3>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100 shadow-inner">
                  <div className="space-y-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Estimated Budget</span>
                    <span className="text-sm font-bold text-slate-800 flex items-center gap-0.5">
                      <DollarSign className="h-4 w-4 text-emerald-600" />
                      {selectedProject.budget}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Target Timeframe</span>
                    <span className="text-sm font-bold text-slate-800 flex items-center gap-0.5">
                      <Calendar className="h-4 w-4 text-emerald-600" />
                      {selectedProject.timeline}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Project Specification details</h4>
                  <p className="text-xs text-slate-600 leading-relaxed font-medium whitespace-pre-wrap">{selectedProject.description}</p>
                </div>

                <div className="space-y-2 pt-2">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Required Architect Specializations</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedProject.skills.map((skill, idx) => (
                      <span key={idx} className="bg-slate-50 border border-slate-100 text-slate-600 font-semibold text-[11px] px-3 py-1 rounded-md">
                        🛠️ {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400 block font-medium">Briefer / Client Contact</span>
                    <span className="text-xs font-bold text-slate-700">{selectedProject.ownerName}</span>
                  </div>

                  {currentUser.role === "architect" && selectedProject.status === "open" && !isBidding && (
                    <button
                      onClick={() => setIsBidding(true)}
                      className="bg-slate-900 border border-slate-800 text-white font-bold text-xs px-5 py-3 rounded-xl hover:bg-emerald-600 transition-colors shadow-md shadow-slate-100 flex items-center gap-2 active:scale-95 animate-bounce"
                    >
                      <Send className="h-4 w-4" />
                      <span>Submit Proposal / Draft Bid</span>
                    </button>
                  )}
                </div>
              </div>

              {/* BID/PROPOSAL WRITING MODAL/BLOCK */}
              {isBidding && (
                <div className="bg-gradient-to-br from-white to-teal-50/10 border border-emerald-500/20 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-widest flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-emerald-600" />
                      Draft Bid Proposal & Blueprint attach
                    </h3>
                    <button
                      onClick={() => setIsBidding(false)}
                      className="text-xs text-slate-400 hover:text-slate-800 font-bold"
                    >
                      Discard Draft
                    </button>
                  </div>
                  <form onSubmit={handleSubmitBid} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">My bidding Price</label>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                          <input
                            type="number"
                            required
                            placeholder="e.g. 155000"
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-4 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white"
                            value={priceBid}
                            onChange={e => setPriceBid(e.target.value)}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1">My custom timeframe</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. 2.5 Months"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white"
                          value={timeframe}
                          onChange={e => setTimeframe(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Specialty Pitch & Design Strategy</label>
                      <textarea
                        required
                        rows={4}
                        placeholder="Explain of why you are suited. Explain passive heating concepts or space saving solutions. *Note: A standard workspace blueprint is pre-attached to your proposal on submission!"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white"
                        value={pitch}
                        onChange={e => setPitch(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsBidding(false)}
                        className="bg-slate-100 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="bg-slate-950 text-white text-xs font-bold px-5 py-2.5 rounded-xl hover:bg-emerald-600 transition-colors shadow-md shadow-emerald-50"
                      >
                        Transmit Proposal package
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: LIST OF RECEIVED PROPOSALS */}
            <div className="space-y-4">
              <h3 className="text-xs font-extrabold uppercase text-slate-500 tracking-wider">
                Recieved Proposals ({proposals.length})
              </h3>

              <div className="space-y-3">
                {proposals.length === 0 ? (
                  <div className="text-center p-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <User className="h-8 w-8 text-slate-300 mx-auto mb-2 animate-pulse" />
                    <p className="text-xs text-slate-400 font-medium italic">No proposals recieved yet for this brief.</p>
                  </div>
                ) : (
                  proposals.map(prop => (
                    <div
                      key={prop.id}
                      className={`bg-white border rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-3 transition-colors ${
                        prop.status === "accepted" ? "border-emerald-400 bg-emerald-50/5" : "border-slate-100"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">🧑‍🎨 {prop.architectName}</span>
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border tracking-wide uppercase ${
                            prop.status === "accepted"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                              : "bg-slate-50 text-slate-600 border-slate-100"
                          }`}>
                            {prop.status}
                          </span>
                        </div>
                        <p className="text-[10px] text-emerald-600 font-bold -mt-1">{prop.architectSpecialty}</p>

                        <div className="grid grid-cols-2 gap-2 bg-slate-50/75 p-2 rounded-xl text-center border border-slate-100">
                          <div>
                            <span className="text-[9px] text-slate-400 font-semibold uppercase block">Price Bid</span>
                            <span className="text-xs font-bold text-slate-700">{prop.priceBid}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-400 font-semibold uppercase block">Timeframe</span>
                            <span className="text-xs font-bold text-slate-700">{prop.timeframe}</span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-500 italic bg-slate-50/20 p-2 rounded border border-slate-100 leading-relaxed font-medium line-clamp-4">
                          "{prop.pitch}"
                        </p>
                      </div>

                      {/* ACTIONS ON PROPOSALS */}
                      <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-50">
                        <button
                          onClick={() => onJoinCadRoom(prop.projectId, prop.cadDesign)}
                          className="w-full bg-teal-600/10 hover:bg-teal-600 hover:text-white text-teal-700 font-bold text-[10px] py-1.5 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span>Load Proposal CAD in Sandbox</span>
                        </button>
                        
                        {currentUser.role === "client" && prop.status === "pending" && (
                          <div className="flex gap-1">
                            <button
                              onClick={() => handleUpdateProposalStatus(prop.id, "accepted")}
                              className="flex-1 bg-slate-900 border border-slate-850 hover:bg-emerald-600 text-white font-bold text-[10px] py-1 px-2.5 rounded-md transition-colors"
                            >
                              Accept Bid
                            </button>
                            <button
                              onClick={() => handleUpdateProposalStatus(prop.id, "rejected")}
                              className="bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-500 font-medium text-[10px] py-1 px-2.5 rounded-md border border-slate-150 transition-colors"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
