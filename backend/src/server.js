import express from "express";
import cors from "cors";
import prisma from "./config/db.js";
import { clerkMiddleware } from "@clerk/express";
import { serve } from "inngest/express";

import { inngest, functions } from "./inngest/index.js";
import workspaceRouter from "./routes/workspaceRoutes.js";
import projectRouter from "./routes/projectRoutes.js";
import taskRouter from "./routes/taskRouters.js";
import commentRouter from "./routes/commentRouters.js";
import { protect } from "./middlewares/authMiddleware.js";

const app = express();

app.use(cors());
app.use(express.json());

// Clerk middleware must run before protected routes
app.use(clerkMiddleware());

// Inngest
app.use(
  "/api/inngest",
  serve({
    client: inngest,
    functions,
  }),
);

// Prisma test
app.get("/", (req, res) => {
  res.json({
    message: "Node.js API connected to Neon using Prisma!",
  });
});

// Create user (development test only)
app.post("/users", async (req, res) => {
  try {
    const { name, email, clerkId } = req.body;

    if (!name || !email || !clerkId) {
      return res.status(400).json({
        message: "Missing required fields",
      });
    }

    const user = await prisma.user.upsert({
      where: { id: clerkId },
      update: { name, email },
      create: { id: clerkId, name, email },
    });

    return res.status(201).json(user);
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: error.message,
    });
  }
});

// Get all users (development test only)
app.get("/users", async (req, res) => {
  try {
    const users = await prisma.user.findMany();
    return res.json(users);
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
});

// Workspace routes
app.use("/api/workspaces", protect, workspaceRouter);
app.use("/api/projects", protect, projectRouter);
app.use("/api/tasks", protect, taskRouter);
app.use("/api/comments", protect, commentRouter);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
