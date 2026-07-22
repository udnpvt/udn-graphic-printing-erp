import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { ERPDataState, ActivityLog, Invoice, Customer, CreditLedgerEntry } from "./src/types";

const app = express();
const PORT = 3000;

// Set high limits for JSON payloads (for base64 uploaded files)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

const DATA_FILE_PATH = path.join(process.cwd(), "data-store.json");

// Default initial state for UDN Graphic & Printing
const DEFAULT_STATE: ERPDataState = {
  companyProfile: {
    logoUrl: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><circle cx="50" cy="50" r="45" fill="%231e3a8a"/><text x="50" y="55" font-family="sans-serif" font-size="28" font-weight="bold" fill="white" text-anchor="middle">UDN</text></svg>`,
    companyName: "UDN Graphic & Printing",
    ownerName: "Nishantha Pathiraja",
    phone: "+94 77 123 4567",
    whatsapp: "+94 77 123 4567",
    email: "nishanthapathiraja12@gmail.com",
    address: "No. 45, Colombo Road, Kandy, Sri Lanka",
  },
  settings: {
    language: "en",
    theme: "glassmorphism",
    autoBackup: true,
    lowStockAlertThreshold: 5,
  },
  adminPasswordHash: "admin123", // Plain text fallback or simple hash for demo simplicity
  products: [
    { id: "P001", name: "A4 Glossy Photo Paper Ream", purchasePrice: 1200, costPrice: 1200, sellingPrice: 1600, unit: "Ream", stockQuantity: 25 },
    { id: "P002", name: "Premium Sticker Roll (Matte)", purchasePrice: 15000, costPrice: 15000, sellingPrice: 19500, unit: "Roll", stockQuantity: 8 },
    { id: "P003", name: "High-Gloss Banner Flex Roll", purchasePrice: 22000, costPrice: 22000, sellingPrice: 28000, unit: "Roll", stockQuantity: 5 },
  ],
  services: [
    { id: "S001", name: "Flex Banner Print", sizeSpec: "2x3 ft", defaultPrice: 1500, description: "Standard resolution visual vinyl banner", status: "active" },
    { id: "S002", name: "Flex Banner Print", sizeSpec: "3x6 ft", defaultPrice: 4500, description: "Standard resolution visual vinyl banner", status: "active" },
    { id: "S003", name: "Flex Banner Print", sizeSpec: "4x8 ft", defaultPrice: 8000, description: "High resolution premium graphics vinyl banner", status: "active" },
    { id: "S004", name: "Laser Document Print", sizeSpec: "A4", defaultPrice: 20, description: "Single-sided monochrome laser print", status: "active" },
    { id: "S005", name: "Laser Document Print", sizeSpec: "A3", defaultPrice: 80, description: "Single-sided full color high-fidelity print", status: "active" },
    { id: "S006", name: "Premium Sticker Printing", sizeSpec: "Custom Width x Height", defaultPrice: 350, description: "Sticker print charged per square foot", status: "active" },
  ],
  customers: [
    { id: "C001", name: "Samantha Perera", phone: "+94 71 456 7890", address: "Kandy Road, Pilimathalawa", email: "samantha@example.com", notes: "Prefers prompt WhatsApp delivery updates.", creditBalance: 0, pendingCredit: 0 },
    { id: "C002", name: "Priyantha Bandara", phone: "+94 72 111 2222", address: "Gampola Road, Peradeniya", email: "priyantha@example.com", notes: "Corporate client, recurring logo designs.", creditBalance: 0, pendingCredit: 0 },
    { id: "C003", name: "Kandy Sports Club", phone: "+94 81 222 3333", address: "Baladaksha Mawatha, Kandy", email: "sports@example.com", notes: "Sponsorship and event display banner orders.", creditBalance: 0, pendingCredit: 0 },
  ],
  creditLedgers: [],
  rawMaterials: [
    { id: "M001", purchaseDate: "2026-07-01", materialName: "Matte Vinyl Sticker Film", name: "Matte Vinyl Sticker Film", supplier: "Apex Suppliers", quantity: 12, unitPrice: 8500, unitCost: 8500, totalPrice: 102000, notes: "Stored in Roll Rack A", unit: "Rolls", threshold: 5 },
    { id: "M002", purchaseDate: "2026-07-05", materialName: "Eco-Solvent ink Cyan", name: "Eco-Solvent ink Cyan", supplier: "InkChem Ltd", quantity: 4, unitPrice: 6500, unitCost: 6500, totalPrice: 26000, notes: "Premium formulation", unit: "Liters", threshold: 2 },
  ],
  purchaseLogs: [],
  invoices: [
    {
      id: "INV-0001",
      date: "2026-07-12",
      time: "10:30",
      customerId: "C001",
      customerName: "Samantha Perera",
      customerPhone: "+94 71 456 7890",
      items: [
        { name: "Flex Banner Print (2x3 ft)", description: "Welcome board visual", unitPrice: 1500, quantity: 5, amount: 7500 },
        { name: "A4 Glossy Photo Paper Ream", description: "Product Purchase", unitPrice: 1600, quantity: 2, amount: 3200 }
      ],
      subTotal: 10700,
      discount: 700,
      grandTotal: 10000,
      paidAmount: 5000,
      balance: 5000, // Rs. 5000 Outstanding
      extraAmount: 0,
      extraAmountHandling: null,
      designStatus: "ready",
      deliveryStatus: "pending",
      dueDate: "2026-07-18",
    },
    {
      id: "INV-0002",
      date: "2026-07-13",
      time: "14:15",
      customerId: "C002",
      customerName: "Priyantha Bandara",
      customerPhone: "+94 72 111 2222",
      items: [
        { name: "Premium Sticker Printing", description: "Food packaging decals (10 sqft)", unitPrice: 350, quantity: 10, amount: 3500 }
      ],
      subTotal: 3500,
      discount: 0,
      grandTotal: 3500,
      paidAmount: 1000,
      balance: 2500, // Rs. 2500 Outstanding
      extraAmount: 0,
      extraAmountHandling: null,
      designStatus: "designing",
      deliveryStatus: "pending",
      dueDate: "2026-07-20",
    },
    {
      id: "INV-0003",
      date: "2026-07-14",
      time: "09:00",
      customerId: "C003",
      customerName: "Kandy Sports Club",
      customerPhone: "+94 81 222 3333",
      items: [
        { name: "Flex Banner Print (4x8 ft)", description: "Rugby championship main display", unitPrice: 8000, quantity: 2, amount: 16000 }
      ],
      subTotal: 16000,
      discount: 1000,
      grandTotal: 15000,
      paidAmount: 3000,
      balance: 12000, // Rs. 12000 Outstanding
      extraAmount: 0,
      extraAmountHandling: null,
      designStatus: "pending",
      deliveryStatus: "pending",
      dueDate: "2026-07-25",
    }
  ],
  expenses: [
    { id: "E001", date: "2026-07-10", category: "Rent", description: "Shop rental July", amount: 45000, notes: "Paid to landlord directly" },
    { id: "E002", date: "2026-07-11", category: "Electricity", description: "Power bill June", amount: 18500, notes: "CEB online payment" },
  ],
  incomes: [
    { id: "I001", date: "2026-07-12", source: "Invoice Payment", description: "INV-0001 initial deposit", amount: 5000 },
    { id: "I002", date: "2026-07-13", source: "Invoice Payment", description: "INV-0002 initial deposit", amount: 1000 },
    { id: "I003", date: "2026-07-14", source: "Invoice Payment", description: "INV-0003 initial deposit", amount: 3000 },
  ],
  activityLogs: [
    { id: "L001", timestamp: "2026-07-15T08:00:00Z", user: "Admin", action: "System Initialized", details: "Initial database pre-populated successfully." },
  ],
  openingBalance: 150000,
};

// State persistence helpers
function loadState(): ERPDataState {
  try {
    if (fs.existsSync(DATA_FILE_PATH)) {
      const fileContent = fs.readFileSync(DATA_FILE_PATH, "utf-8");
      return JSON.parse(fileContent);
    }
  } catch (error) {
    console.error("Error loading state from disk:", error);
  }
  // If file doesn't exist or corrupt, write defaults
  saveState(DEFAULT_STATE);
  return DEFAULT_STATE;
}

function saveState(state: ERPDataState) {
  try {
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(state, null, 2), "utf-8");
  } catch (error) {
    console.error("Error saving state to disk:", error);
  }
}

// Global active server clients for real-time SSE sync
let clients: any[] = [];

function broadcastUpdate(state: ERPDataState) {
  clients.forEach((client) => {
    try {
      client.write(`data: ${JSON.stringify({ type: "SYNC", data: state })}\n\n`);
    } catch (e) {
      console.error("Error broadcasting to SSE client:", e);
    }
  });
}

// helper to add activity log
function addLog(state: ERPDataState, action: string, details: string) {
  const newLog: ActivityLog = {
    id: `L_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    timestamp: new Date().toISOString(),
    user: "Admin",
    action,
    details,
  };
  state.activityLogs.unshift(newLog);
  if (state.activityLogs.length > 200) {
    state.activityLogs = state.activityLogs.slice(0, 200);
  }
}

// API Routes

// Real-time synchronization SSE connection
app.get("/api/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  // Send current state immediately upon connection
  const currentState = loadState();
  res.write(`data: ${JSON.stringify({ type: "INITIAL", data: currentState })}\n\n`);

  clients.push(res);

  req.on("close", () => {
    clients = clients.filter((client) => client !== res);
  });
});

// Load raw state
app.get("/api/data", (req, res) => {
  res.json(loadState());
});

// Update state whole/partial
app.post("/api/data/update", (req, res) => {
  try {
    const updatedState = req.body as ERPDataState;
    if (!updatedState || !updatedState.companyProfile) {
      return res.status(400).json({ error: "Invalid state data" });
    }
    saveState(updatedState);
    broadcastUpdate(updatedState);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Reset database to completely empty clean state OR prepopulate basic company profile
app.post("/api/data/reset", (req, res) => {
  try {
    const type = req.query.type; // "empty" or "demo"
    let newState: ERPDataState;

    if (type === "empty") {
      newState = {
        companyProfile: {
          logoUrl: "",
          companyName: "UDN Graphic & Printing",
          ownerName: "Nishantha Pathiraja",
          phone: "",
          whatsapp: "",
          email: "",
          address: "",
        },
        settings: {
          language: "en",
          theme: "glassmorphism",
          autoBackup: true,
          lowStockAlertThreshold: 5,
        },
        adminPasswordHash: "admin123",
        products: [],
        services: [],
        customers: [],
        creditLedgers: [],
        rawMaterials: [],
        purchaseLogs: [],
        invoices: [],
        expenses: [],
        incomes: [],
        activityLogs: [
          { id: `L_${Date.now()}`, timestamp: new Date().toISOString(), user: "Admin", action: "Data Reset", details: "All records, products, services, customers, invoices and ledger entries deleted." }
        ],
      };
    } else {
      newState = JSON.parse(JSON.stringify(DEFAULT_STATE));
      newState.activityLogs.unshift({
        id: `L_${Date.now()}`,
        timestamp: new Date().toISOString(),
        user: "Admin",
        action: "Demo Reloaded",
        details: "Pre-populated sample graphic & printing records restored."
      });
    }

    saveState(newState);
    broadcastUpdate(newState);
    res.json({ success: true, data: newState });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Restore backup from JSON upload
app.post("/api/data/restore", (req, res) => {
  try {
    const backupState = req.body as ERPDataState;
    if (!backupState || !backupState.companyProfile || !Array.isArray(backupState.invoices)) {
      return res.status(400).json({ error: "Invalid backup JSON schema structure" });
    }
    
    // Maintain correct logs
    addLog(backupState, "Backup Restored", "System state successfully restored from local backup JSON file.");
    saveState(backupState);
    broadcastUpdate(backupState);
    res.json({ success: true, data: backupState });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Log custom actions from frontend (like Login, print, share)
app.post("/api/data/log", (req, res) => {
  try {
    const { action, details } = req.body;
    if (!action) return res.status(400).json({ error: "Missing action" });

    const state = loadState();
    addLog(state, action, details || "");
    saveState(state);
    broadcastUpdate(state);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Authentication endpoint
app.post("/api/auth/login", (req, res) => {
  const { password } = req.body;
  const state = loadState();
  if (password === state.adminPasswordHash) {
    addLog(state, "Login Successful", "Administrator logged into ERP Console.");
    saveState(state);
    broadcastUpdate(state);
    return res.json({ success: true });
  }
  
  addLog(state, "Login Failed", "Unauthorized entry attempt made with invalid credentials.");
  saveState(state);
  broadcastUpdate(state);
  res.status(401).json({ error: "Invalid administrator password." });
});

// Admin change password
app.post("/api/auth/change-password", (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const state = loadState();
  if (currentPassword !== state.adminPasswordHash) {
    return res.status(400).json({ error: "Incorrect current password." });
  }
  state.adminPasswordHash = newPassword;
  addLog(state, "Password Changed", "Admin dashboard security password successfully updated.");
  saveState(state);
  broadcastUpdate(state);
  res.json({ success: true });
});

async function startServer() {
  // Vite middleware for development HMR-less static files
  if (process.env.NODE_ENV !== "production") {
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`UDN Graphic ERP Server is live on http://0.0.0.0:${PORT}`);
  });
}

startServer();
