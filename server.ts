import express from "express";
import http from "http";
import path from "path";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const _filename = typeof __filename !== "undefined" ? __filename : "/server.ts";
const _dirname = typeof __dirname !== "undefined" ? __dirname : __dirname;

const app = express();
const server = http.createServer(app);
const PORT = 3000;

app.use(express.json({ limit: "20mb" }));

// Initialize GenAI
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// IN-MEMORY STORES - STORES STATE PERSISTENTLY
const PIN_STORE = [
  {
    id: "pin-1",
    title: "Cantilevered Glass Pavillion",
    description: "An elegant minimalist concrete and glass structure floating over a forested shoreline. Employs post-tensioned columns and double-pane low-E glass panels.",
    imageUrl: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    category: "Minimalist",
    architectName: "Kengo Tange",
    architectId: "user-kengo",
    likes: 42,
    comments: [
      { sender: "Sarah Jenkins", text: "Stunning span! How do you handle thermal bridging at the floor joints?" },
      { sender: "Liam Patel", text: "Pure poetry. Love the shadow line at the base." }
    ]
  },
  {
    id: "pin-2",
    title: "Eco-Symbiotic Forest Canopy House",
    description: "This design utilizes glulam (glue-laminated timber) portal frames and a living vertical facade to filter light while collecting and recycling greywater.",
    imageUrl: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
    category: "Sustainable",
    architectName: "Mariam Hadid",
    architectId: "user-mariam",
    likes: 89,
    comments: [
      { sender: "Elena Rostova", text: "Living facades are tough in dry seasons. Beautiful work on the irrigation circuit!" }
    ]
  },
  {
    id: "pin-3",
    title: "Monolithic brutalist Library concept",
    description: "Textured grid patterns, deep recessed portals, and light wells casting high-contrast shadows into a subterranean archive repository.",
    imageUrl: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
    category: "Brutalist",
    architectName: "Jean-Paul Corbusier",
    architectId: "user-jean",
    likes: 67,
    comments: []
  },
  {
    id: "pin-4",
    title: "Parametric Pavilion of Fluid Dynamics",
    description: "A shell structure computed dynamically using multi-agent optimization models, built from modular fiber-reinforced polymer tiles.",
    imageUrl: "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80",
    category: "Parametric",
    architectName: "Zaha Sterling",
    architectId: "user-zaha",
    likes: 125,
    comments: []
  }
];

const PROJECT_STORE = [
  {
    id: "project-1",
    title: "Sustainable Shoreline Visitor Lodge",
    description: "We are seeking proposals for a 2,500 sq ft off-grid visitor facility. The design must harmonize with rugged coastal dunes, maximize solar orientation, and use local materials. Budgets should include conceptual plans.",
    budget: "$180,000",
    timeline: "4 Months",
    skills: ["Sustainable Design", "CAD Layout", "Timber Framing"],
    ownerName: "National Park Service",
    ownerEmail: "nps@example.com",
    status: "open",
    createdAt: new Date().toISOString()
  },
  {
    id: "project-2",
    title: "Contemporary Multi-Generational Loft",
    description: "Renovation proposal for a 3-bedroom warehouse loft. Need an open collaborative CAD concept partition to satisfy privacy for elderly parents and young kids while retaining a double-height steel truss architecture look.",
    budget: "$95,000",
    timeline: "2 Months",
    skills: ["Interior Architecture", "Metal Framing", "Lighting Layouts"],
    ownerName: "The Miller Family",
    ownerEmail: "millers@example.com",
    status: "open",
    createdAt: new Date().toISOString()
  }
];

const PROPOSAL_STORE = [
  {
    id: "prop-1",
    projectId: "project-1",
    architectId: "user-active",
    architectName: "Alex Mercer, AIA",
    architectSpecialty: "Ecological Integration & Sustainable Systems",
    priceBid: "$165,000",
    timeframe: "3 Months",
    pitch: "Our concept leverages local cedar cladding, vertical wind flow ventilation, and a custom solar canopy. Included is our live CAD draft of the visitor floorplan which optimizes solar gains and incorporates public reading nooks directly looking over the ocean.",
    status: "pending",
    createdAt: new Date().toISOString(),
    cadDesign: {
      walls: [
        { id: "w1", startX: 50, startY: 100, endX: 550, endY: 100, selected: false },
        { id: "w2", startX: 550, startY: 100, endX: 550, endY: 450, selected: false },
        { id: "w3", startX: 550, startY: 450, endX: 50, endY: 450, selected: false },
        { id: "w4", startX: 50, startY: 450, endX: 50, endY: 100, selected: false },
        { id: "w_partition", startX: 300, startY: 100, endX: 300, endY: 350, selected: false }
      ],
      openings: [
        { id: "d1", type: "door", x: 150, y: 450, size: 60, rotation: 180, label: "Main Entry" },
        { id: "win1", type: "window", x: 400, y: 100, size: 80, rotation: 0, label: "Coastal Vista Window" },
        { id: "win2", type: "window", x: 550, y: 250, size: 60, rotation: 90, label: "Ocean Lounge Window" }
      ],
      furniture: [
        { id: "f1", type: "table", x: 180, y: 200, width: 80, height: 120, label: "Information Desk" },
        { id: "f2", type: "sofa", x: 420, y: 320, width: 60, height: 140, label: "Shoreline Bench" },
        { id: "f3", type: "chair", x: 120, y: 200, width: 40, height: 40, label: "Attendant Chair" }
      ],
      labels: [
        { id: "l1", text: "EXHIBIT & INFORMATION SPACE", x: 70, y: 140, color: "#1e293b" },
        { id: "l2", text: "SHORELINE VIEWING LOUNGE", x: 330, y: 220, color: "#0f766e" },
        { id: "l3", text: "Solar Oriented Core Area", x: 180, y: 410, color: "#b45309" }
      ],
      dimensions: [
        { id: "dim1", startX: 50, startY: 80, endX: 550, endY: 80, label: "50'-0\" Main Span" },
        { id: "dim2", startX: 570, startY: 100, endX: 570, endY: 450, label: "35'-0\" Width" }
      ]
    }
  }
];

const CHAT_STORE = [
  {
    id: "chat-msg-1",
    roomId: "project-1",
    senderId: "client-nps",
    senderName: "NPS Admin (Client)",
    senderRole: "client",
    message: "Welcome and thank you all for checking out this littoral preserve design challenge. Real-time collaborations on the CAD sheets will build consensus fast!",
    timestamp: new Date(Date.now() - 3600000).toISOString()
  },
  {
    id: "chat-msg-2",
    roomId: "project-1",
    senderId: "user-active",
    senderName: "Alex Mercer, AIA",
    senderRole: "architect",
    message: "Thank you! I have uploaded a first-stage CAD design concept with a post-tension glass facade. Let's inspect, test or alter in real-time.",
    timestamp: new Date(Date.now() - 1800000).toISOString()
  }
];

// CAD Realtime Session Elements cache (Room ID -> CAD Element dataset)
const DYNAMIC_CAD_ROOMS: Record<string, any> = {
  "project-1": {
    walls: [
      { id: "w1", startX: 50, startY: 100, endX: 550, endY: 100, selected: false },
      { id: "w2", startX: 550, startY: 100, endX: 550, endY: 450, selected: false },
      { id: "w3", startX: 550, startY: 450, endX: 50, endY: 450, selected: false },
      { id: "w4", startX: 50, startY: 450, endX: 50, endY: 100, selected: false },
      { id: "w_partition", startX: 300, startY: 100, endX: 300, endY: 350, selected: false }
    ],
    openings: [
      { id: "d1", type: "door", x: 150, y: 450, size: 60, rotation: 180, label: "Main Entry" },
      { id: "win1", type: "window", x: 400, y: 100, size: 80, rotation: 0, label: "Coastal Vista Window" },
      { id: "win2", type: "window", x: 550, y: 250, size: 60, rotation: 90, label: "Ocean View Slider" }
    ],
    furniture: [
      { id: "f1", type: "table", x: 180, y: 200, width: 80, height: 120, label: "Information Desk" },
      { id: "f2", type: "sofa", x: 420, y: 320, width: 60, height: 140, label: "Shoreline Bench" },
      { id: "f3", type: "chair", x: 120, y: 200, width: 40, height: 40, label: "Attendant Chair" }
    ],
    labels: [
      { id: "l1", text: "EXHIBIT & INFORMATION SPACE", x: 70, y: 140, color: "#1e293b" },
      { id: "l2", text: "SHORELINE VIEWING LOUNGE", x: 330, y: 220, color: "#0f766e" },
      { id: "l3", text: "Solar Oriented Core Area", x: 180, y: 410, color: "#b45309" }
    ],
    dimensions: [
      { id: "dim1", startX: 50, startY: 80, endX: 550, endY: 80, label: "50'-0\" Main Span" },
      { id: "dim2", startX: 570, startY: 100, endX: 570, endY: 450, label: "35'-0\" Width" }
    ]
  },
  "project-2": {
    walls: [
      { id: "w2-1", startX: 50, startY: 50, endX: 550, endY: 50, selected: false },
      { id: "w2-2", startX: 550, startY: 50, endX: 550, endY: 450, selected: false },
      { id: "w2-3", startX: 550, startY: 450, endX: 50, endY: 450, selected: false },
      { id: "w2-4", startX: 50, startY: 450, endX: 50, endY: 50, selected: false }
    ],
    openings: [
      { id: "d2-1", type: "door", x: 100, y: 450, size: 60, rotation: 180, label: "Entry Lift Door" }
    ],
    furniture: [
      { id: "f2-1", type: "table", x: 250, y: 200, width: 100, height: 160, label: "Collaborative Bench" }
    ],
    labels: [
      { id: "l2-1", text: "OPEN WAREHOUSE LOFT CONCEPT", x: 150, y: 100, color: "#334155" }
    ],
    dimensions: [
      { id: "dim2-1", startX: 50, startY: 30, endX: 550, endY: 30, label: "50'-0\" Loft Span" }
    ]
  },
  "freeform": {
    walls: [],
    openings: [],
    furniture: [],
    labels: [
      { id: "l-f-1", text: "FREE DRAWING CAD BOARD", x: 200, y: 220, color: "#64748b" }
    ],
    dimensions: []
  }
};


// ------------------ API ROUTES ------------------

// PINS REST
app.get("/api/pins", (req, res) => {
  res.json(PIN_STORE);
});

app.post("/api/pins", (req, res) => {
  const { title, description, imageUrl, category, architectName } = req.body;
  const newPin = {
    id: `pin-${Date.now()}`,
    title: title || "Untitled Blueprint Idea",
    description: description || "",
    imageUrl: imageUrl || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    category: category || "General",
    architectName: architectName || "Guest Architect",
    architectId: "user-active",
    likes: 0,
    comments: []
  };
  PIN_STORE.unshift(newPin);
  res.status(201).json(newPin);
});

app.post("/api/pins/:id/like", (req, res) => {
  const pin = PIN_STORE.find(p => p.id === req.params.id);
  if (pin) {
    pin.likes += 1;
    res.json({ success: true, likes: pin.likes });
  } else {
    res.status(404).json({ error: "Pin not found" });
  }
});

app.post("/api/pins/:id/comment", (req, res) => {
  const { sender, text } = req.body;
  const pin = PIN_STORE.find(p => p.id === req.params.id);
  if (pin && text) {
    const comment = { sender: sender || "Anonymous Enthusiast", text };
    pin.comments.push(comment);
    res.json({ success: true, comments: pin.comments });
  } else {
    res.status(404).json({ error: "Pin not found or missing text" });
  }
});

// PROJECTS RESR
app.get("/api/projects", (req, res) => {
  res.json(PROJECT_STORE);
});

app.post("/api/projects", (req, res) => {
  const { title, description, budget, timeline, skills, ownerName, ownerEmail } = req.body;
  const newProject = {
    id: `project-${Date.now()}`,
    title,
    description,
    budget: budget || "TBD",
    timeline: timeline || "1 Month",
    skills: skills || [],
    ownerName: ownerName || "Architect client",
    ownerEmail: ownerEmail || "client@example.com",
    status: "open",
    createdAt: new Date().toISOString()
  };
  PROJECT_STORE.unshift(newProject);
  
  // Set up template CAD room dynamically
  DYNAMIC_CAD_ROOMS[newProject.id] = {
    walls: [
      { id: "w1", startX: 100, startY: 100, endX: 500, endY: 100, selected: false },
      { id: "w2", startX: 500, startY: 100, endX: 500, endY: 400, selected: false },
      { id: "w3", startX: 500, startY: 400, endX: 100, endY: 400, selected: false },
      { id: "w4", startX: 100, startY: 400, endX: 100, endY: 100, selected: false }
    ],
    openings: [],
    furniture: [],
    labels: [
      { id: "lbl", text: `${title.toUpperCase()} BOUNDARY`, x: 120, y: 130, color: "#1e293b" }
    ],
    dimensions: []
  };

  res.status(201).json(newProject);
});

// PROPOSALS REST
app.get("/api/projects/:id/proposals", (req, res) => {
  const proposals = PROPOSAL_STORE.filter(p => p.projectId === req.params.id);
  res.json(proposals);
});

app.post("/api/projects/:id/proposals", (req, res) => {
  const { architectName, architectSpecialty, priceBid, timeframe, pitch, cadDesign } = req.body;
  const newProposal = {
    id: `prop-${Date.now()}`,
    projectId: req.params.id,
    architectId: "user-active",
    architectName: architectName || "Alex Mercer, AIA",
    architectSpecialty: architectSpecialty || "General Practitioner",
    priceBid: priceBid || "$10,000",
    timeframe: timeframe || "1 Month",
    pitch: pitch || "",
    status: "pending",
    createdAt: new Date().toISOString(),
    cadDesign: cadDesign || DYNAMIC_CAD_ROOMS[req.params.id] || { walls: [], openings: [], furniture: [], labels: [], dimensions: [] }
  };
  PROPOSAL_STORE.push(newProposal);
  res.status(201).json(newProposal);
});

app.post("/api/proposals/:id/status", (req, res) => {
  const { status } = req.body;
  const prop = PROPOSAL_STORE.find(p => p.id === req.params.id);
  if (prop) {
    prop.status = status;
    // If accepted, update the project status too
    if (status === "accepted") {
      const proj = PROJECT_STORE.find(p => p.id === prop.projectId);
      if (proj) proj.status = "awarded";
    }
    res.json({ success: true, proposal: prop });
  } else {
    res.status(404).json({ error: "Proposal not found" });
  }
});

// REST CHATS
app.get("/api/chats/:roomId", (req, res) => {
  const messages = CHAT_STORE.filter(msg => msg.roomId === req.params.roomId);
  res.json(messages);
});

// INITIALIZE CAD ROOM GET ENDPOINT
app.get("/api/cad/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const data = DYNAMIC_CAD_ROOMS[roomId] || DYNAMIC_CAD_ROOMS["freeform"];
  res.json(data);
});


// ------------------ GEMINI CLIENT REVIEW AND CAD GENERATOR API ------------------

app.post("/api/ai/review-design", async (req, res) => {
  if (!ai) {
    return res.status(200).json({
      feedback: "### ⚠️ Gemini API Key not set\nPlease configure your `GEMINI_API_KEY` in the Secrets tab (Settings > Secrets) to enable smart, real-time client reviews and interactive AI modifications.\n\nHere is a local simulated architectural insight:\n- Integrate dual entries to avoid egress jams.\n- Solar panel pitches should be 32° south-orientated."
    });
  }

  const { cadData, description } = req.body;
  try {
    const formattedData = JSON.stringify(cadData, null, 2);
    const prompt = `You are a professional architectural client reviewing a site plan for this project description: "${description || "Coastal Dunes Cabin"}".
    Review the following 2D CAD layout data (represented as JSON, with walls, openings, furniture, labels, and dimensions).
    
    CAD Layout JSON:
    ${formattedData}
    
    Perform a professional and friendly critique. Ensure you:
    1. Assess spatial flow (is the layout cramped? do doors/windows clear furniture?).
    2. Assess environmental and climate fitness (such as solar positioning, wind paths, and local ecological impacts).
    3. List 3 specific, constructive design suggestions.
    
    Structure your feedback cleanly in elegant Markdown. Use headers, bullet points, and highlight terms like "Solar gains", "Spatials", etc.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ feedback: response.text });
  } catch (error: any) {
    console.error("Gemini Design Review Error:", error);
    res.status(500).json({ error: error.message || "Failed to trigger AI critique" });
  }
});

app.post("/api/ai/modify-design", async (req, res) => {
  if (!ai) {
    return res.status(200).json({
      error: "Gemini API key is required to synthesize layout modifications dynamically. Please configure GEMINI_API_KEY."
    });
  }

  const { cadData, prompt } = req.body;
  try {
    const systemInstruction = `You are an expert CAD draftsperson assistant.
    The architect has an existing 2D plan and wants to make instant modifications on-the-fly.
    Analyze the user's current elements and prompt, then return the COMPLETED updated elements representation in strict JSON format.
    
    Do NOT change existing items unless asked. You can add or reposition items.
    
    Coordinates are on a standard 600x500 Grid (0,0 to 600,500). Please preserve coordinate bounds.
    Elements definition:
    - walls: Array of { id: string, startX: number, startY: number, endX: number, endY: number }
    - openings: Array of { id: string, type: "door"|"window", x: number, y: number, size: number, rotation: number, label: string } (rotation is degrees)
    - furniture: Array of { id: string, type: "table"|"sofa"|"chair"|"bed", x: number, y: number, width: number, height: number, label: string }
    - labels: Array of { id: string, text: string, x: number, y: number, color: string }
    - dimensions: Array of { id: string, startX: number, startY: number, endX: number, endY: number, label: string }

    Return ONLY a valid JSON object matching the parent shape:
    {
       "walls": [...],
       "openings": [...],
       "furniture": [...],
       "labels": [...],
       "dimensions": [...]
    }
    No wrappers, no markdown codeblocks, just the plain raw JSON.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Existing CAD design layout:
      ${JSON.stringify(cadData)}

      User's request for modification: "${prompt}"`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      }
    });

    const cleanResultText = response.text?.trim() || "{}";
    const updatedCad = JSON.parse(cleanResultText);
    res.json(updatedCad);
  } catch (error: any) {
    console.error("Gemini Live CAD Edit error:", error);
    res.status(500).json({ error: error.message || "Failed to modify floorplan with AI" });
  }
});


// ------------------ DEVELOPMENT VITE MIDDLEWARE SETUP ------------------
(async () => {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = require("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
})();


// ------------------ WEBSOCKET CONNECTION & ROOMS Broadcaster ------------------

const wss = new WebSocketServer({ noServer: true });

// Track active connections: Client WS -> RoomID & metadata
interface ActiveClient {
  ws: WebSocket;
  roomId: string;
  userId: string;
  name: string;
  color: string;
}

const activeSockets = new Map<WebSocket, ActiveClient>();

wss.on("connection", (ws: WebSocket) => {
  ws.on("message", (messageStr: string) => {
    try {
      const message = JSON.parse(messageStr);
      const { type, roomId, userId, name, color, data } = message;

      if (type === "join") {
        // Associate client with room
        activeSockets.set(ws, {
          ws,
          roomId: roomId || "freeform",
          userId: userId || `u-${Date.now()}`,
          name: name || "Anonymous Architect",
          color: color || "#0d9488",
        });

        // Sync initial CAD state
        const currentData = DYNAMIC_CAD_ROOMS[roomId] || DYNAMIC_CAD_ROOMS["freeform"];
        ws.send(JSON.stringify({
          type: "cad-sync",
          data: currentData
        }));

        // Send a system message that someone joined
        broadcastToRoom(roomId, {
          type: "presence-alert",
          text: `${name || "An architect"} joined the live session.`,
          activeCount: getActiveCountInRoom(roomId)
        }, ws);
        return;
      }

      const clientInfo = activeSockets.get(ws);
      if (!clientInfo) return;

      const activeRoomId = clientInfo.roomId;

      if (type === "chat-message") {
        const chatMsg = {
          id: `chat-msg-${Date.now()}`,
          roomId: activeRoomId,
          senderId: clientInfo.userId,
          senderName: clientInfo.name,
          senderRole: data.senderRole || "architect",
          message: data.message,
          timestamp: new Date().toISOString()
        };
        CHAT_STORE.push(chatMsg);
        
        broadcastToRoom(activeRoomId, {
          type: "chat-reply",
          data: chatMsg
        });
      }

      else if (type === "cad-delta") {
        // Save the updated room layout
        if (data) {
          DYNAMIC_CAD_ROOMS[activeRoomId] = data;
        }
        // Broadcast the update to other designers in the room
        broadcastToRoom(activeRoomId, {
          type: "cad-sync",
          data: data
        }, ws);
      }

      else if (type === "cursor-transmit") {
        // Broadcast user's mouse pointer inside coordinate plane to other users
        broadcastToRoom(activeRoomId, {
          type: "cursor-broadcast",
          userId: clientInfo.userId,
          name: clientInfo.name,
          color: clientInfo.color,
          x: data.x,
          y: data.y
        }, ws);
      }

    } catch (e) {
      console.error("WS parsing exception:", e);
    }
  });

  ws.on("close", () => {
    const clientInfo = activeSockets.get(ws);
    if (clientInfo) {
      const { roomId, name } = clientInfo;
      activeSockets.delete(ws);
      
      broadcastToRoom(roomId, {
        type: "presence-alert",
        text: `${name} disconnected.`,
        activeCount: getActiveCountInRoom(roomId)
      });
    }
  });
});

function getActiveCountInRoom(roomId: string): number {
  let count = 0;
  for (const client of activeSockets.values()) {
    if (client.roomId === roomId) count++;
  }
  return count;
}

function broadcastToRoom(roomId: string, payload: any, senderWs?: WebSocket) {
  const payloadStr = JSON.stringify(payload);
  for (const [ws, client] of activeSockets.entries()) {
    if (client.roomId === roomId && ws !== senderWs && ws.readyState === WebSocket.OPEN) {
      ws.send(payloadStr);
    }
  }
}

// Attach Websocket server upgrade to our Node HTTP server on upgrade header
server.on("upgrade", (request, socket, head) => {
  const pathname = new URL(request.url || "", `http://${request.headers.host}`).pathname;
  if (pathname === "/ws" || pathname === "/ws/") {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  } else {
    socket.destroy();
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[ArchHub Server] live & active on http://0.0.0.0:${PORT}`);
});
