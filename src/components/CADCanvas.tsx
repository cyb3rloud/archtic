import React, { useState, useEffect, useRef } from "react";
import {
  CADCanvasState,
  CADWall,
  CADOpening,
  CADFurniture,
  CADLabel,
  CADDimension,
  AppUser
} from "../types";
import {
  Square,
  Sparkles,
  Undo,
  Trash2,
  Move,
  MessageSquare,
  Users,
  Grid,
  CheckCircle2,
  AlertCircle,
  VolumeX,
  Compass,
  ArrowRight,
  RefreshCw,
  Plus,
  Play
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface CADCanvasProps {
  roomId: string; // "project-1", "project-2", or "freeform"
  currentUser: AppUser;
  onSendMessage: (msg: string) => void;
  overrideInitialState?: CADCanvasState | null;
}

export default function CADCanvas({ roomId, currentUser, onSendMessage, overrideInitialState }: CADCanvasProps) {
  // Master canvas drawing state
  const [elements, setElements] = useState<CADCanvasState>({
    walls: [],
    openings: [],
    furniture: [],
    labels: [],
    dimensions: []
  });

  const [drawMode, setDrawMode] = useState<"walls" | "doors" | "windows" | "furniture" | "text" | "dimensions" | "select">("select");
  const [selectedFurnitureType, setSelectedFurnitureType] = useState<"table" | "sofa" | "chair" | "bed">("table");
  const [textLabelInput, setTextLabelInput] = useState("");
  const [textLabelColor, setTextLabelColor] = useState("#0f766e");
  const [isSnapToGrid, setIsSnapToGrid] = useState(true);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [selectedElementType, setSelectedElementType] = useState<"wall" | "opening" | "furniture" | "label" | "dimension" | null>(null);

  // Active WebSocket state
  const wsRef = useRef<WebSocket | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [activeClientsCount, setActiveClientsCount] = useState(1);
  const [presenceAlerts, setPresenceAlerts] = useState<string[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, { name: string; color: string; x: number; y: number }>>({});

  // AI Review states
  const [aiCritique, setAiCritique] = useState("");
  const [isReviewLoading, setIsReviewLoading] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [isAiModifying, setIsAiModifying] = useState(false);
  const [aiModLogs, setAiModLogs] = useState<string[]>([]);

  // Canvas interaction refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingWallRef = useRef(false);
  const wallStartRef = useRef<{ x: number; y: number } | null>(null);
  const currentMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const GRID_SIZE = 20;

  // Initial Rest fetch for cache backup
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const res = await fetch(`/api/cad/${roomId}`);
        if (res.ok) {
          const data = await res.json();
          setElements(data);
        }
      } catch (err) {
        console.error("Failed fetching initial CAD state:", err);
      }
    };
    
    if (overrideInitialState) {
      setElements(overrideInitialState);
    } else {
      fetchInitialData();
    }
  }, [roomId, overrideInitialState]);

  // WebSocket Server Lifecycle Management
  useEffect(() => {
    const connectWS = () => {
      setConnectionStatus("connecting");
      const isHttps = window.location.protocol === "https:";
      const wsUrl = `${isHttps ? "wss:" : "ws:"}//${window.location.host}/ws`;

      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        setConnectionStatus("connected");
        // Transmit Join Room packet
        socket.send(JSON.stringify({
          type: "join",
          roomId,
          userId: currentUser.id,
          name: currentUser.name,
          color: currentUser.avatarColor
        }));
      };

      socket.onmessage = (event) => {
        try {
          const pack = JSON.parse(event.data);
          
          if (pack.type === "cad-sync") {
            setElements(pack.data);
          } 
          
          else if (pack.type === "presence-alert") {
            setActiveClientsCount(pack.activeCount || 1);
            if (pack.text) {
              setPresenceAlerts(prev => [...prev.slice(-3), pack.text]);
            }
          } 
          
          else if (pack.type === "cursor-broadcast") {
            setRemoteCursors(prev => ({
              ...prev,
              [pack.userId]: {
                name: pack.name,
                color: pack.color,
                x: pack.x,
                y: pack.y
              }
            }));
          }
        } catch (err) {
          console.error("WS event load issue:", err);
        }
      };

      socket.onclose = () => {
        setConnectionStatus("disconnected");
        // Attempt clean reconnect after 3 seconds
        setTimeout(() => {
          if (wsRef.current?.readyState === WebSocket.CLOSED) {
            connectWS();
          }
        }, 4000);
      };

      socket.onerror = () => {
        setConnectionStatus("disconnected");
      };
    };

    connectWS();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [roomId, currentUser]);

  // Re-draw Canvas on any modifications
  useEffect(() => {
    drawCADSheet();
  }, [elements, drawMode, selectedElementId, remoteCursors]);

  // Broadcast layout delta updates asynchronously helper
  const broadcastDelta = (updatedState: CADCanvasState) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: "cad-delta",
        roomId,
        data: updatedState
      }));
    }
  };

  const getSnappedCoords = (x: number, y: number) => {
    if (!isSnapToGrid) return { x, y };
    const snappedX = Math.round(x / GRID_SIZE) * GRID_SIZE;
    const snappedY = Math.round(y / GRID_SIZE) * GRID_SIZE;
    return { x: snappedX, y: snappedY };
  };

  // HTML5 Core Canvas Drafting Code
  const drawCADSheet = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Drawing Grid System
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += GRID_SIZE) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += GRID_SIZE) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // DRAW WALLS
    elements.walls.forEach(wall => {
      const isSelected = selectedElementId === wall.id && selectedElementType === "wall";
      ctx.strokeStyle = isSelected ? "#0d9488" : "#1e293b";
      ctx.lineWidth = isSelected ? 8 : 5;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(wall.startX, wall.startY);
      ctx.lineTo(wall.endX, wall.endY);
      ctx.stroke();

      // Draw Joint End Circles
      ctx.fillStyle = isSelected ? "#0d9488" : "#64748b";
      ctx.beginPath();
      ctx.arc(wall.startX, wall.startY, 4, 0, Math.PI * 2);
      ctx.arc(wall.endX, wall.endY, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // DRAW OPENINGS (DOORS / WINDOWS ON WALLS)
    elements.openings.forEach(op => {
      const isSelected = selectedElementId === op.id && selectedElementType === "opening";
      ctx.save();
      ctx.translate(op.x, op.y);
      ctx.rotate((op.rotation * Math.PI) / 180);

      if (op.type === "door") {
        ctx.strokeStyle = isSelected ? "#0d9488" : "#854d0e";
        ctx.lineWidth = 3;
        // Swing Arc Door
        ctx.beginPath();
        ctx.arc(0, 0, op.size, 0, Math.PI / 2); // 90 deg swing
        ctx.stroke();
        // Door panel
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, op.size);
        ctx.stroke();
      } else {
        // Window double rectangle design
        ctx.strokeStyle = isSelected ? "#0d9488" : "#0284c7";
        ctx.fillStyle = "#e0f2fe";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(-op.size / 2, -6, op.size, 12);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-op.size / 2, 0);
        ctx.lineTo(op.size / 2, 0);
        ctx.stroke();
      }

      // Small details
      ctx.fillStyle = isSelected ? "#0d9488" : "#475569";
      ctx.font = "bold 9px sans-serif";
      ctx.fillText(op.label, -20, op.type === "door" ? op.size + 12 : 20);
      ctx.restore();
    });

    // DRAW FURNITURE
    elements.furniture.forEach(f => {
      const isSelected = selectedElementId === f.id && selectedElementType === "furniture";
      ctx.strokeStyle = isSelected ? "#0d9488" : "#b45309";
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.fillStyle = isSelected ? "rgba(13, 148, 136, 0.15)" : "#fff7ed";

      ctx.beginPath();
      ctx.rect(f.x, f.y, f.width, f.height);
      ctx.fill();
      ctx.stroke();

      // Aesthetic table pattern or bed pillows
      if (f.type === "bed") {
        ctx.fillStyle = "#ffd8a8";
        ctx.fillRect(f.x + 8, f.y + 8, f.width - 16, 20); // pillow
      } else if (f.type === "table") {
        // table grid lines
        ctx.strokeStyle = "rgba(180, 83, 9, 0.2)";
        ctx.strokeRect(f.x + 6, f.y + 6, f.width - 12, f.height - 12);
      }

      ctx.fillStyle = "#475569";
      ctx.font = "bold 10px sans-serif";
      ctx.fillText(f.label.toUpperCase(), f.x + 8, f.y + f.height / 2 + 3);
    });

    // DRAW ANNOTATIVE TEXT LABELS
    elements.labels.forEach(lbl => {
      const isSelected = selectedElementId === lbl.id && selectedElementType === "label";
      ctx.fillStyle = isSelected ? "#0d9488" : lbl.color;
      ctx.font = isSelected ? "bold 13px sans-serif" : "bold 11px sans-serif";
      ctx.fillText(`🏷️ ${lbl.text}`, lbl.x, lbl.y);
    });

    // DRAW MEASUREMENTS / DIMENSIONS
    elements.dimensions.forEach(dim => {
      const isSelected = selectedElementId === dim.id && selectedElementType === "dimension";
      ctx.strokeStyle = isSelected ? "#0d9488" : "#475569";
      ctx.fillStyle = isSelected ? "#0d9488" : "#334155";
      ctx.lineWidth = 1.5;

      // Draw main dimension line
      ctx.beginPath();
      ctx.moveTo(dim.startX, dim.startY);
      ctx.lineTo(dim.endX, dim.endY);
      ctx.stroke();

      // Draw tick marks at ends
      ctx.beginPath();
      ctx.moveTo(dim.startX - 5, dim.startY - 5);
      ctx.lineTo(dim.startX + 5, dim.startY + 5);
      ctx.moveTo(dim.endX - 5, dim.endY - 5);
      ctx.lineTo(dim.endX + 5, dim.endY + 5);
      ctx.stroke();

      // Calculation tag label (midpoint insertion)
      const midX = (dim.startX + dim.endX) / 2;
      const midY = (dim.startY + dim.endY) / 2;
      ctx.font = "bold 9px monospace";
      ctx.fillText(dim.label, midX - 25, midY - 6);
    });

    // DRAW CURRENT LIVE INTERACTION LINE (IF USER IS ACTIVELY DRAFTING A WALL)
    if (drawMode === "walls" && isDrawingWallRef.current && wallStartRef.current) {
      ctx.strokeStyle = "#0ea5e9";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(wallStartRef.current.x, wallStartRef.current.y);
      const snapEnd = getSnappedCoords(currentMousePosRef.current.x, currentMousePosRef.current.y);
      ctx.lineTo(snapEnd.x, snapEnd.y);
      ctx.stroke();

      // Distance tag
      const dx = snapEnd.x - wallStartRef.current.x;
      const dy = snapEnd.y - wallStartRef.current.y;
      const lengthPx = Math.sqrt(dx*dx + dy*dy);
      const lengthFt = (lengthPx / 10).toFixed(1); // 10px = 1ft ratio
      ctx.fillStyle = "#0284c7";
      ctx.font = "bold 10px monospace";
      ctx.fillText(`${lengthFt}' - 0"`, snapEnd.x + 10, snapEnd.y - 10);
    }

    // DRAW COLLABORATOR REMOTE CURSORS
    Object.entries(remoteCursors).forEach(([userId, val]) => {
      const payload = val as { name: string; color: string; x: number; y: number };
      ctx.save();
      // Draw transparent path pointer
      ctx.fillStyle = payload.color;
      ctx.beginPath();
      ctx.arc(payload.x, payload.y, 6, 0, Math.PI * 2);
      ctx.fill();

      // Labeled banner
      ctx.font = "bold 9px sans-serif";
      ctx.fillStyle = "#334155";
      ctx.fillRect(payload.x + 8, payload.y - 12, payload.name.length * 6, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(payload.name, payload.x + 10, payload.y - 1);
      ctx.restore();
    });
  };

  // MOUSE CLICKS & DRAW ACTIONS
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xRaw = e.clientX - rect.left;
    const yRaw = e.clientY - rect.top;
    const { x, y } = getSnappedCoords(xRaw, yRaw);

    if (drawMode === "walls") {
      if (!isDrawingWallRef.current) {
        isDrawingWallRef.current = true;
        wallStartRef.current = { x, y };
      } else {
        // Double click/second click drops wall
        if (wallStartRef.current) {
          const newWall: CADWall = {
            id: `w-${Date.now()}`,
            startX: wallStartRef.current.x,
            startY: wallStartRef.current.y,
            endX: x,
            endY: y
          };
          const nextState = {
            ...elements,
            walls: [...elements.walls, newWall]
          };
          setElements(nextState);
          broadcastDelta(nextState);
          isDrawingWallRef.current = false;
          wallStartRef.current = null;
        }
      }
    } 
    
    else if (drawMode === "doors" || drawMode === "windows") {
      const newOpening: CADOpening = {
        id: `op-${Date.now()}`,
        type: drawMode === "doors" ? "door" : "window",
        x,
        y,
        size: drawMode === "doors" ? 40 : 60,
        rotation: 0, // default orientation
        label: drawMode === "doors" ? "Interior door" : "Window pane"
      };
      const nextState = {
        ...elements,
        openings: [...elements.openings, newOpening]
      };
      setElements(nextState);
      broadcastDelta(nextState);
      setDrawMode("select");
    }

    else if (drawMode === "furniture") {
      const sizeMap = {
        table: { w: 60, h: 100 },
        sofa: { w: 50, h: 120 },
        chair: { w: 40, h: 40 },
        bed: { w: 100, h: 120 }
      };
      const dimensions = sizeMap[selectedFurnitureType];
      const newFurn: CADFurniture = {
        id: `f-${Date.now()}`,
        type: selectedFurnitureType,
        x: x - dimensions.w / 2, // center drop
        y: y - dimensions.h / 2,
        width: dimensions.w,
        height: dimensions.h,
        label: selectedFurnitureType
      };
      const nextState = {
        ...elements,
        furniture: [...elements.furniture, newFurn]
      };
      setElements(nextState);
      broadcastDelta(nextState);
      setDrawMode("select");
    }

    else if (drawMode === "text") {
      if (!textLabelInput.trim()) return;
      const newLabel: CADLabel = {
        id: `lbl-${Date.now()}`,
        text: textLabelInput,
        x,
        y,
        color: textLabelColor
      };
      const nextState = {
        ...elements,
        labels: [...elements.labels, newLabel]
      };
      setElements(nextState);
      broadcastDelta(nextState);
      setTextLabelInput("");
      setDrawMode("select");
    }

    else if (drawMode === "dimensions") {
      if (!wallStartRef.current) {
        wallStartRef.current = { x, y };
      } else {
        const dx = x - wallStartRef.current.x;
        const dy = y - wallStartRef.current.y;
        const ft = (Math.sqrt(dx*dx + dy*dy) / 10).toFixed(1);
        const newDim: CADDimension = {
          id: `dim-${Date.now()}`,
          startX: wallStartRef.current.x,
          startY: wallStartRef.current.y,
          endX: x,
          endY: y,
          label: `${ft}' - 0"`
        };
        const nextState = {
          ...elements,
          dimensions: [...elements.dimensions, newDim]
        };
        setElements(nextState);
        broadcastDelta(nextState);
        wallStartRef.current = null;
        setDrawMode("select");
      }
    }

    else if (drawMode === "select") {
      // Find element under click to allow dragging or deleting
      const detected = scanElementAtCoords(xRaw, yRaw);
      if (detected) {
        setSelectedElementId(detected.id);
        setSelectedElementType(detected.type as any);
        isDraggingRef.current = true;
        dragOffsetRef.current = {
          x: xRaw - detected.x,
          y: yRaw - detected.y
        };
      } else {
        setSelectedElementId(null);
        setSelectedElementType(null);
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    currentMousePosRef.current = { x, y };

    // Broadcast cursor position for collaborative designers
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: "cursor-transmit",
        data: { x, y }
      }));
    }

    // Handle Wall Drawing refresh
    if (drawMode === "walls" && isDrawingWallRef.current) {
      drawCADSheet();
    }

    // Handle drag movement of element
    if (drawMode === "select" && isDraggingRef.current && selectedElementId) {
      const snapPos = getSnappedCoords(x - dragOffsetRef.current.x, y - dragOffsetRef.current.y);
      const nextState = moveElementInState(selectedElementId, snapPos.x, snapPos.y);
      setElements(nextState);
    }
  };

  const handleCanvasMouseUp = () => {
    isDraggingRef.current = false;
    if (drawMode === "select" && selectedElementId) {
      // Broadcast final moved elements state
      broadcastDelta(elements);
    }
  };

  // Auxiliary search helper to isolate clicked entities
  const scanElementAtCoords = (x: number, y: number) => {
    // 1. Scan labels (approx bounds)
    for (const lbl of elements.labels) {
      if (Math.abs(lbl.x - x) < 50 && Math.abs(lbl.y - y) < 15) {
        return { type: "label", id: lbl.id, x: lbl.x, y: lbl.y };
      }
    }
    // 2. Scan furniture
    for (const f of elements.furniture) {
      if (x >= f.x && x <= f.x + f.width && y >= f.y && y <= f.y + f.height) {
        return { type: "furniture", id: f.id, x: f.x, y: f.y };
      }
    }
    // 3. Scan openings
    for (const op of elements.openings) {
      if (Math.abs(op.x - x) < 30 && Math.abs(op.y - y) < 30) {
        return { type: "opening", id: op.id, x: op.x, y: op.y };
      }
    }
    // 4. Scan walls (approx line projection distance)
    for (const w of elements.walls) {
      const dist = pointToLineDistance(x, y, w.startX, w.startY, w.endX, w.endY);
      if (dist < 10) {
        return { type: "wall", id: w.id, x: w.startX, y: w.startY };
      }
    }
    return null;
  };

  const pointToLineDistance = (x: number, y: number, x1: number, y1: number, x2: number, y2: number) => {
    const A = x - x1;
    const B = y - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;
    if (lenSq !== 0) param = dot / lenSq;

    let xx, yy;
    if (param < 0) {
      xx = x1;
      yy = y1;
    } else if (param > 1) {
      xx = x2;
      yy = y2;
    } else {
      xx = x1 + param * C;
      yy = y1 + param * D;
    }

    const dx = x - xx;
    const dy = y - yy;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const moveElementInState = (id: string, newX: number, newY: number): CADCanvasState => {
    return {
      walls: elements.walls.map(w => {
        if (w.id === id) {
          const dx = w.endX - w.startX;
          const dy = w.endY - w.startY;
          return { ...w, startX: newX, startY: newY, endX: newX + dx, endY: newY + dy };
        }
        return w;
      }),
      openings: elements.openings.map(op => {
        if (op.id === id) return { ...op, x: newX, y: newY };
        return op;
      }),
      furniture: elements.furniture.map(f => {
        if (f.id === id) return { ...f, x: newX, y: newY };
        return f;
      }),
      labels: elements.labels.map(lbl => {
        if (lbl.id === id) return { ...lbl, x: newX, y: newY };
        return lbl;
      }),
      dimensions: elements.dimensions.map(dim => {
        if (dim.id === id) {
          const dx = dim.endX - dim.startX;
          const dy = dim.endY - dim.startY;
          return { ...dim, startX: newX, startY: newY, endX: newX + dx, endY: newY + dy };
        }
        return dim;
      })
    };
  };

  const handleDeleteSelected = () => {
    if (!selectedElementId) return;
    const cleanState = {
      walls: elements.walls.filter(w => w.id !== selectedElementId),
      openings: elements.openings.filter(op => op.id !== selectedElementId),
      furniture: elements.furniture.filter(f => f.id !== selectedElementId),
      labels: elements.labels.filter(lbl => lbl.id !== selectedElementId),
      dimensions: elements.dimensions.filter(dim => dim.id !== selectedElementId)
    };
    setElements(cleanState);
    broadcastDelta(cleanState);
    setSelectedElementId(null);
    setSelectedElementType(null);
  };

  const rotateSelectedOpening = () => {
    if (selectedElementType !== "opening") return;
    const rotated = {
      ...elements,
      openings: elements.openings.map(op => op.id === selectedElementId ? { ...op, rotation: (op.rotation + 90) % 360 } : op)
    };
    setElements(rotated);
    broadcastDelta(rotated);
  };

  const clearCADMatrix = () => {
    const emptyState = { walls: [], openings: [], furniture: [], labels: [], dimensions: [] };
    setElements(emptyState);
    broadcastDelta(emptyState);
    setSelectedElementId(null);
  };


  // ------------------ AI ENDPOINT CALLS (CLIENT REVIEWS) ------------------

  const handleRequestAiCritique = async () => {
    setIsReviewLoading(true);
    try {
      const res = await fetch("/api/ai/review-design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cadData: elements,
          description: roomId === "project-1" ? "Ecosystem Visitor shoreline chalet" : "Open warehouse structural loft partition"
        })
      });
      const data = await res.json();
      setAiCritique(data.feedback);
    } catch (e) {
      console.error(e);
      setAiCritique("⚠️ Critique channel offline temporarily. Check your project credentials.");
    } finally {
      setIsReviewLoading(false);
    }
  };

  const handleAiMutationPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;

    setIsAiModifying(true);
    setAiModLogs(p => ["📡 Sending vectors core state to Gemini...", "⚙️ Recalculating wall coordinates..."]);
    try {
      const res = await fetch("/api/ai/modify-design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cadData: elements, prompt: aiPrompt })
      });
      if (res.ok) {
        const mutatedData = await res.json();
        if (mutatedData && (mutatedData.walls || mutatedData.furniture)) {
          setElements(mutatedData);
          broadcastDelta(mutatedData);
          setAiModLogs(p => ["✅ Element layouts recalculated!", "✨ Blueprint mutated dynamically on-the-fly!"]);
          setAiPrompt("");
          
          // Trigger a collaborative message
          onSendMessage(`💡 Real-time modifications complete! AI integrated: "${aiPrompt}"`);
        } else {
          setAiModLogs(["❌ Model did not return valid vectors. Rephrase."]);
        }
      } else {
        const errData = await res.json();
        setAiModLogs([`⚠️ Error: ${errData.error || "Generation rejected"}`]);
      }
    } catch (err) {
      setAiModLogs(["⚠️ Connection interrupted. Ensure GEMINI_API_KEY is configured."]);
    } finally {
      setIsAiModifying(false);
    }
  };


  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6" id="cad-sandbox">
      {/* TOOLBAR SIDE PANEL */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between space-y-5" id="cad-utils">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-50 pb-3">
            <h3 className="text-xs font-extrabold uppercase text-slate-500 tracking-wider">Drafting Tools</h3>
            <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
              connectionStatus === "connected"
                ? "bg-teal-50 text-teal-700 border-teal-100"
                : "bg-amber-50 text-amber-700 border-amber-100 animate-pulse"
            }`}>
              <Users className="h-3 w-3" />
              <span>{activeClientsCount} Live</span>
            </span>
          </div>

          {/* Mode Selector */}
          <div className="grid grid-cols-2 gap-2" id="toolbar-toggles">
            <button
              onClick={() => { setDrawMode("select"); }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-left border transition-all text-xs font-bold ${
                drawMode === "select"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-50"
                  : "bg-slate-50 text-slate-700 border-slate-150 hover:bg-slate-100"
              }`}
            >
              <Move className="h-3.5 w-3.5 shrink-0" />
              <span>Select/Drag</span>
            </button>
            <button
              onClick={() => { setDrawMode("walls"); }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-left border transition-all text-xs font-bold ${
                drawMode === "walls"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-50"
                  : "bg-slate-50 text-slate-700 border-slate-150 hover:bg-slate-100"
              }`}
            >
              <div className="h-3 w-3 bg-current rounded-sm mr-0.5" />
              <span>Draw Wall</span>
            </button>
            <button
              onClick={() => { setDrawMode("doors"); }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-left border transition-all text-xs font-bold ${
                drawMode === "doors"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-50"
                  : "bg-slate-50 text-slate-700 border-slate-150 hover:bg-slate-100"
              }`}
            >
              <span className="text-xs">🚪</span>
              <span>Hinged Door</span>
            </button>
            <button
              onClick={() => { setDrawMode("windows"); }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-left border transition-all text-xs font-bold ${
                drawMode === "windows"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-50"
                  : "bg-slate-50 text-slate-700 border-slate-150 hover:bg-slate-100"
              }`}
            >
              <span className="text-xs">🪟</span>
              <span>Double Window</span>
            </button>
          </div>

          {/* Furniture tool selector */}
          <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl space-y-2">
            <button
              onClick={() => { setDrawMode("furniture"); }}
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold ${
                drawMode === "furniture" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>🛋️ Drop Furniture</span>
              <span className="text-[10px] background-emerald px-1.5 rounded uppercase">Selected</span>
            </button>
            <div className="grid grid-cols-4 gap-1.5">
              {(["table", "sofa", "chair", "bed"] as const).map(fType => (
                <button
                  key={fType}
                  onClick={() => {
                    setSelectedFurnitureType(fType);
                    setDrawMode("furniture");
                  }}
                  className={`py-1 rounded text-[10px] font-extrabold border uppercase transition-colors ${
                    selectedFurnitureType === fType && drawMode === "furniture"
                      ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                      : "bg-white text-slate-600 border-slate-150 hover:bg-slate-50"
                  }`}
                >
                  {fType}
                </button>
              ))}
            </div>
          </div>

          {/* Linear Dimensioning tool */}
          <button
            onClick={() => { setDrawMode("dimensions"); }}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left border transition-all text-xs font-bold ${
              drawMode === "dimensions"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-slate-50 text-slate-700 border-slate-150 hover:bg-slate-100"
            }`}
          >
            <span className="text-xs">📏</span>
            <span>Dimension Span Measure</span>
          </button>

          {/* Custom label annotation dropping */}
          <div className="space-y-2 bg-slate-50 border border-slate-100 p-3 rounded-xl">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Text Annotator</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Label name (e.g., MASTER LAB)"
                className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none"
                value={textLabelInput}
                onChange={e => {
                  setTextLabelInput(e.target.value);
                  setDrawMode("text");
                }}
              />
              <input
                type="color"
                className="w-7 h-7 rounded overflow-hidden mt-0.5 outline-none cursor-pointer border-none"
                value={textLabelColor}
                onChange={e => setTextLabelColor(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* CAD state controllers & selected parameters */}
        <div className="space-y-3.5 pt-4 border-t border-slate-100">
          <div>
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase cursor-pointer">
              <input
                type="checkbox"
                checked={isSnapToGrid}
                onChange={e => setIsSnapToGrid(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>Snap to 20px Drafting Grid</span>
            </label>
          </div>

          {selectedElementId && (
            <div className="bg-slate-900 text-white p-3 rounded-xl text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase">
                <span>Selected {selectedElementType}</span>
                <span className="text-emerald-400">Targeted</span>
              </div>
              <div className="flex gap-2">
                {selectedElementType === "opening" && (
                  <button
                    onClick={rotateSelectedOpening}
                    className="flex-1 bg-teal-800 hover:bg-teal-700 px-2 py-1.5 rounded font-semibold text-[10px] transition-colors"
                  >
                    🔄 Rotate Swing
                  </button>
                )}
                <button
                  onClick={handleDeleteSelected}
                  className="bg-rose-950 hover:bg-rose-900 px-2 py-1.5 rounded font-semibold text-[10px] transition-colors flex items-center justify-center gap-1 block"
                >
                  <Trash2 className="h-3 w-3 inline" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}

          <button
            onClick={clearCADMatrix}
            className="w-full bg-slate-50/50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 hover:border-rose-100 font-bold text-[10px] py-2 rounded-xl transition-all uppercase tracking-wider"
          >
            Clear Draft Sandbox
          </button>
        </div>
      </div>

      {/* CENTER STAGE: VECTORS CANVAS AND COLLABORATIVE FEED */}
      <div className="xl:col-span-2 space-y-4" id="canvas-column">
        {/* Connection health warning */}
        <div className="bg-white border border-slate-150 p-3 rounded-2xl flex items-center justify-between text-xs font-semibold shadow-sm" id="health-check">
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${connectionStatus === "connected" ? "bg-teal-500 animate-ping" : "bg-red-500 animate-pulse"}`} />
            <span className="text-slate-700">
              {connectionStatus === "connected" ? `Collaborator channel active • Designing sheet: ${roomId.toUpperCase()}` : "Channel offline. Attempting handshake..."}
            </span>
          </div>
          {presenceAlerts.length > 0 && (
            <span className="text-[10px] text-teal-600 italic font-bold">
              📢 {presenceAlerts[presenceAlerts.length - 1]}
            </span>
          )}
        </div>

        {/* Vector Canvas element container */}
        <div className="bg-slate-100 rounded-3xl border border-slate-250 p-2 overflow-auto flex justify-center shadow-inner relative" id="canvas-mesh">
          <canvas
            ref={canvasRef}
            width={600}
            height={500}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            className="bg-white rounded-2xl border border-slate-200 cursor-crosshair shadow-lg block max-w-full"
            id="drafting-hardware-board"
          />

          {/* Quick instructions HUD overlay */}
          <div className="absolute bottom-5 right-5 bg-slate-900/90 backdrop-blur border border-white/10 p-3 rounded-xl text-[10px] text-white space-y-1 shadow-2xl">
            <p className="font-bold border-b border-white/10 pb-1 text-emerald-400">Drafting Shortcuts</p>
            <p>🔧 Wall Mode: Click first node, scroll/pull, click second node.</p>
            <p>🚪/🪟 Opening Modes: Direct click on wall to place.</p>
            <p>🎛️ Movability: Double-click items in Select mode, drag to snap.</p>
          </div>
        </div>

        {/* AI INSTANT DESIGN GENERATOR / NATURAL LANGUAGE CAD MODIFIER */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-5 text-white shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-400 animate-pulse" />
              <h4 className="font-bold text-sm">Advanced Gemini On-The-Fly Alterations</h4>
            </div>
            <span className="text-[9px] background-emerald/25 text-emerald-300 font-extrabold bg-emerald-500/15 border border-emerald-500/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Gemini 3.5-flash
            </span>
          </div>

          <form onSubmit={handleAiMutationPrompt} className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. 'Add a table and 4 chairs in the center area' or 'Add double balcony doors'"
              className="flex-1 bg-slate-800/80 border border-slate-700 rounded-xl px-4 py-3 text-xs placeholder-slate-400 focus:outline-none focus:border-emerald-400 transition-colors"
              value={aiPrompt}
              onChange={e => setAiPrompt(e.target.value)}
              disabled={isAiModifying}
            />
            <button
              type="submit"
              disabled={isAiModifying}
              className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-700 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors shadow-lg active:scale-95"
            >
              {isAiModifying ? "Computing..." : "Alter Floorplan"}
            </button>
          </form>

          {aiModLogs.length > 0 && (
            <div className="bg-black/40 border border-slate-800/80 rounded-lg p-3 font-mono text-[9px] text-teal-300 space-y-1">
              {aiModLogs.map((log, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <span className="text-[8px] text-slate-500">&gt;_</span>
                  <span>{log}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: REVIEWS CHANNELS */}
      <div className="space-y-6" id="reviews-column">
        {/* INSTANT CLIENT REVIEWS SANDBOX */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4" id="ai-review-sandbox">
          <div className="flex items-center justify-between border-b border-slate-50 pb-3">
            <h3 className="text-xs font-extrabold uppercase text-slate-500 tracking-wider">Simulated Client Review</h3>
            <button
              onClick={handleRequestAiCritique}
              disabled={isReviewLoading}
              className="flex items-center gap-1.5 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 font-bold text-[10px] px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-emerald-100 transition-all active:scale-95 shrink-0"
            >
              {isReviewLoading ? <RefreshCw className="h-3 w-3 animate-spin text-emerald-600" /> : <Sparkles className="h-3 w-3 text-emerald-600" />}
              <span>Simulate Client Critique</span>
            </button>
          </div>

          <div className="max-h-[380px] overflow-y-auto pr-1 text-xs text-slate-600 space-y-3 leading-relaxed scrollbar-none" id="critique-container">
            {aiCritique ? (
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl space-y-2 whitespace-pre-wrap font-medium critique-body markdown-body">
                {aiCritique}
              </div>
            ) : (
              <div className="text-center py-12 text-slate-400 italic font-medium space-y-3">
                <Compass className="h-8 w-8 text-slate-350 mx-auto animate-pulse" />
                <p>Click "Simulate Client Critique" above to query Gemini about structural flow, spatial clearance, solar gains, and climate integrity indices!</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
