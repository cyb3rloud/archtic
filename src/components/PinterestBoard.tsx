import React, { useState, useEffect } from "react";
import { Pin } from "../types";
import { Heart, MessageSquare, Search, Plus, X, UploadCloud, Tag, Compass } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface PinterestBoardProps {
  currentUser: { name: string; id: string };
}

export default function PinterestBoard({ currentUser }: PinterestBoardProps) {
  const [pins, setPins] = useState<Pin[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activePin, setActivePin] = useState<Pin | null>(null);
  const [commentText, setCommentText] = useState("");
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

  // New Pin form fields
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImgUrl, setNewImgUrl] = useState("");
  const [newCategory, setNewCategory] = useState("Minimalist");

  const categories = ["All", "Minimalist", "Sustainable", "Brutalist", "Parametric", "Industrial", "Residential"];

  const fetchPins = async () => {
    try {
      const res = await fetch("/api/pins");
      const data = await res.json();
      setPins(data);
    } catch (err) {
      console.error("Failed to load pins:", err);
    }
  };

  useEffect(() => {
    fetchPins();
  }, []);

  const handleLike = async (pinId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/pins/${pinId}/like`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setPins(prev => prev.map(p => p.id === pinId ? { ...p, likes: data.likes } : p));
        if (activePin && activePin.id === pinId) {
          setActivePin(prev => prev ? { ...prev, likes: data.likes } : null);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePin || !commentText.trim()) return;

    try {
      const res = await fetch(`/api/pins/${activePin.id}/comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: currentUser.name, text: commentText }),
      });
      const data = await res.json();
      if (data.success) {
        setPins(prev => prev.map(p => p.id === activePin.id ? { ...p, comments: data.comments } : p));
        setActivePin(prev => prev ? { ...prev, comments: data.comments } : null);
        setCommentText("");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handlePublishPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: newTitle || "Modernist Studio Concept",
      description: newDesc,
      imageUrl: newImgUrl || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      category: newCategory,
      architectName: currentUser.name,
    };

    try {
      const res = await fetch("/api/pins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setIsSubmitModalOpen(false);
        setNewTitle("");
        setNewDesc("");
        setNewImgUrl("");
        fetchPins();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredPins = pins.filter(pin => {
    const matchesSearch = pin.title.toLowerCase().includes(search.toLowerCase()) || 
                          pin.description.toLowerCase().includes(search.toLowerCase()) || 
                          pin.architectName.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === "All" || pin.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6" id="pins-main-layout">
      {/* Search and Category Filter Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm" id="pins-filter-bar">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search architectural inspiration, glulam, elevations..."
            className="w-full bg-slate-50/70 border border-slate-100 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
            value={search}
            onChange={e => setSearch(e.target.value)}
            id="pins-search-input"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsSubmitModalOpen(true)}
            className="flex items-center gap-2 bg-slate-900 hover:bg-emerald-600 text-white font-medium text-sm px-4 py-2.5 rounded-xl transition-all shadow-sm shadow-slate-100 active:scale-95"
            id="pins-upload-trigger"
          >
            <Plus className="h-4 w-4" />
            <span>Publish Idea card</span>
          </button>
        </div>
      </div>

      {/* Category Horizontal scroll pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none" id="pins-categories-list">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
              selectedCategory === cat
                ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-50/40"
                : "bg-white text-slate-600 border-slate-100 hover:bg-slate-50 hover:text-slate-950"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Masonry Pinterest-style Grid */}
      {filteredPins.length === 0 ? (
        <div className="text-center py-20 bg-slate-50 rounded-2xl border border-dashed border-slate-200" id="pins-empty-state">
          <Compass className="h-10 w-10 text-slate-300 mx-auto mb-3 animate-pulse" />
          <p className="text-slate-500 text-sm font-medium">No inspiration cards found. Publish a new concept design!</p>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4" id="pinterest-grid">
          {filteredPins.map((pin, index) => (
            <motion.div
              key={pin.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, duration: 0.3 }}
              onClick={() => setActivePin(pin)}
              className="break-inside-avoid bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer group"
              id={`pin-card-${pin.id}`}
            >
              {/* Image Section */}
              <div className="relative overflow-hidden bg-slate-100">
                <img
                  src={pin.imageUrl}
                  alt={pin.title}
                  className="w-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                  referrerPolicy="no-referrer"
                  style={{ maxHeight: "380px" }}
                />
                <div className="absolute top-3 left-3 bg-slate-900/40 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/20">
                  <span className="text-[10px] font-bold text-white tracking-wider uppercase">{pin.category}</span>
                </div>
                {/* Instant Hover Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
                  <p className="text-xs text-emerald-300 font-semibold mb-1">Architect: {pin.architectName}</p>
                  <div className="flex items-center justify-between text-white">
                    <span className="text-xs font-bold line-clamp-1">{pin.title}</span>
                    <div className="flex items-center gap-1.5" onClick={(e) => handleLike(pin.id, e)}>
                      <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
                      <span className="text-xs font-bold">{pin.likes}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Text Info footer */}
              <div className="p-4" id={`pin-info-${pin.id}`}>
                <h3 className="text-sm font-bold text-slate-800 line-clamp-1 group-hover:text-emerald-600 transition-colors">{pin.title}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{pin.description}</p>
                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-50">
                  <span className="text-[10px] bg-slate-50 hover:bg-slate-100 text-slate-600 font-semibold px-2 py-1 rounded-md">
                    🧑‍🎨 {pin.architectName}
                  </span>
                  <div className="flex items-center gap-3 text-slate-400">
                    <div className="flex items-center gap-1 text-xs font-medium hover:text-slate-600">
                      <Heart className="h-3.5 w-3.5" onClick={(e) => handleLike(pin.id, e)} />
                      <span>{pin.likes}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-medium">
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>{pin.comments.length}</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* --- PIN PREVIEW & DETAIL POPUP MODAL --- */}
      <AnimatePresence>
        {activePin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setActivePin(null)}
            id="pin-detail-overlay"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl overflow-hidden max-w-4xl w-full max-h-[85vh] shadow-2xl flex flex-col md:flex-row"
              onClick={e => e.stopPropagation()}
              id="pin-detail-card"
            >
              {/* Left Side: Solid Mockup Representation */}
              <div className="md:w-1/2 bg-slate-900 flex items-center justify-center relative min-h-[300px]">
                <img
                  src={activePin.imageUrl}
                  alt={activePin.title}
                  className="w-full h-full object-cover max-h-[400px] md:max-h-full"
                  referrerPolicy="no-referrer"
                />
                <button
                  onClick={() => setActivePin(null)}
                  className="absolute top-4 left-4 bg-black/50 hover:bg-black/80 text-white rounded-full p-2 border border-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Right Side: Description and Custom Realtime Comments */}
              <div className="md:w-1/2 p-6 md:p-8 flex flex-col h-[550px] md:h-auto overflow-y-auto justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] tracking-wider uppercase font-extrabold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-100">
                      {activePin.category}
                    </span>
                    <button
                      onClick={(e) => handleLike(activePin.id, e)}
                      className="flex items-center gap-1.5 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 px-3 py-1 rounded-full text-xs font-semibold border border-slate-100 transition-colors"
                    >
                      <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                      <span>{activePin.likes} Likes</span>
                    </button>
                  </div>

                  <h2 className="text-xl font-extrabold text-slate-800 tracking-tight leading-snug">{activePin.title}</h2>
                  <p className="text-xs text-slate-500 italic">Disseminated by Architect: {activePin.architectName}</p>
                  <p className="text-sm text-slate-600 leading-relaxed bg-slate-50/50 p-4 rounded-xl border border-slate-100">{activePin.description}</p>

                  <div className="pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-widest mb-3">Professional Q&A panel ({activePin.comments.length})</h4>
                    
                    <div className="space-y-3 max-h-[160px] overflow-y-auto pr-2 scrollbar-none">
                      {activePin.comments.length === 0 ? (
                        <p className="text-xs font-medium text-slate-400 italic">No design inquiries posted yet. Be the first to analyze!</p>
                      ) : (
                        activePin.comments.map((c, i) => (
                          <div key={i} className="bg-slate-50 p-3 rounded-xl border border-slate-100/65 flex flex-col gap-1">
                            <span className="text-xs font-bold text-emerald-700">💬 {c.sender}</span>
                            <span className="text-xs font-medium text-slate-600">{c.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Question builder panel */}
                <form onSubmit={handleAddComment} className="pt-4 border-t border-slate-100 mt-4 flex gap-2">
                  <input
                    type="text"
                    placeholder="Ask the architect a query..."
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs placeholder-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-all"
                    value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="bg-slate-900 hover:bg-emerald-600 text-white font-semibold text-xs px-4 py-2 rounded-xl transition-all"
                  >
                    Post Question
                  </button>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- RECONSTRUCT PUBLISH BLUEPRINT MODAL --- */}
      <AnimatePresence>
        {isSubmitModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setIsSubmitModalOpen(false)}
            id="pin-publish-overlay"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl space-y-5"
              onClick={e => e.stopPropagation()}
              id="pin-publish-card"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-lg font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
                  <UploadCloud className="h-5 w-5 text-emerald-600" />
                  Publish Idea Card
                </h3>
                <button
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-full p-1.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handlePublishPin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Concept Card Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Parasol Timber Canopy Pavilion"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white transition-all"
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Category</label>
                  <select
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-emerald-500"
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value)}
                  >
                    {categories.filter(c => c !== "All").map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Concept Rendering / Mockup Image URL</label>
                  <input
                    type="url"
                    placeholder="e.g. https://images.unsplash.com/..."
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white transition-all text-xs"
                    value={newImgUrl}
                    onChange={e => setNewImgUrl(e.target.value)}
                  />
                  <span className="text-[10px] text-slate-400 italic mt-1 block">Leave empty to auto-load a breathtaking architecture preset illustration.</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Brief description & technical specs</label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Describe spatial ratios, structural load details, passive strategies..."
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2 text-sm placeholder-slate-400 focus:outline-none focus:border-emerald-500 bg-white transition-all text-xs"
                    value={newDesc}
                    onChange={e => setNewDesc(e.target.value)}
                  />
                </div>

                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsSubmitModalOpen(false)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-4 py-2.5 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-all shadow-md shadow-emerald-100 active:scale-95"
                  >
                    Disseminate Pin to Council
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
