
import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN =
  process.env.CLIENT_ORIGIN || `http://localhost:${PORT}`;

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
  console.error("Missing Supabase URL or secret key in .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseSecretKey);

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

// Serve the frontend website
app.use(express.static(path.join(__dirname, "public")));

// Backend health check
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

// Authenticate logged-in users
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : "";

    if (!token) {
      return res.status(401).json({ error: "Missing access token" });
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return res.status(401).json({ error: "Invalid access token" });
    }

    req.user = data.user;
    next();
  } catch (error) {
    res.status(500).json({ error: "Authentication failed" });
  }
}

// Invite a team member
app.post("/api/invite", authenticate, async (req, res) => {
  try {
    const { email, project_id, role = "member" } = req.body;
const projectId = project_id;

    if (!email || !projectId) {
      return res.status(400).json({
        error: "Email and project ID are required"
      });
    }

    const { data: membership, error: memberError } = await supabase
      .from("project_members")
      .select("role")
      .eq("project_id", projectId)
      .eq("user_id", req.user.id)
      .maybeSingle();

    if (memberError) throw memberError;

    if (!membership || !["owner", "admin"].includes(membership.role)) {
      return res.status(403).json({
        error: "You do not have permission to invite members"
      });
    }

    const { error: inviteError } = await supabase
      .from("invitations")
      .insert({
        email,
        project_id: projectId,
        invited_by: req.user.id,
        role
      });

    if (inviteError) throw inviteError;

    res.json({ success: true, message: "Invitation created" });
  } catch (error) {
    console.error("Invitation error:", error.message);
    res.status(500).json({ error: "Could not create invitation" });
  }
});

app.listen(PORT, () => {
  console.log(`TeamFlow server running at http://localhost:${PORT}`);
});
