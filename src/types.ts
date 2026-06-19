// Types representing data models for ArchHub

export interface PinComment {
  sender: string;
  text: string;
}

export interface Pin {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  category: string;
  architectName: string;
  architectId: string;
  likes: number;
  comments: PinComment[];
}

export interface ProjectListing {
  id: string;
  title: string;
  description: string;
  budget: string;
  timeline: string;
  skills: string[];
  ownerName: string;
  ownerEmail: string;
  status: "open" | "awarded";
  createdAt: string;
}

export interface ProposalBid {
  id: string;
  projectId: string;
  architectId: string;
  architectName: string;
  architectSpecialty: string;
  priceBid: string;
  timeframe: string;
  pitch: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
  cadDesign?: CADCanvasState;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderRole: "architect" | "client";
  message: string;
  timestamp: string;
}

// Interactive CAD drafting tools and elements

export interface CADWall {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  selected?: boolean;
}

export interface CADOpening {
  id: string;
  type: "door" | "window";
  x: number;
  y: number;
  size: number; // e.g. width/length
  rotation: number; // degrees
  label: string;
}

export interface CADFurniture {
  id: string;
  type: "table" | "sofa" | "chair" | "bed";
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

export interface CADLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
}

export interface CADDimension {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  label: string;
}

export interface CADCanvasState {
  walls: CADWall[];
  openings: CADOpening[];
  furniture: CADFurniture[];
  labels: CADLabel[];
  dimensions: CADDimension[];
}

// User representation
export interface AppUser {
  id: string;
  name: string;
  role: "architect" | "client";
  specialty?: string;
  avatarColor: string;
}
