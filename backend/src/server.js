import express from "express";
import cors from "cors"
import prisma from "./config/db.js";
import { clerkMiddleware } from '@clerk/express'
import { serve } from "inngest/express";
import { inngest, functions } from "./inngest/index.js"
import workspaceRoutes from "./routes/workspaceRoutes.js";
import { protect } from "./middlewares/authMiddleware.js";

const app = express();
app.use(cors())
app.use(express.json());
app.use(clerkMiddleware())

// ===================== Inngest Test =================================

// Set up the "/api/inngest" (recommended) routes with the serve handler
app.use("/api/inngest", serve({ client: inngest, functions }));

// ===================== !Inngest Test =================================



// ===================== Clerk Test =================================

// app.get('/protected', async (req, res) => {
//   try {
//       // Use `getAuth()` to get the user's `userId`
//       const { isAuthenticated, userId } = getAuth(req)

//       if (!isAuthenticated) {
//         res.status(401).json({ error: 'Unauthorized' })
//         return
//       }

//       // Use the `getUser()` method to get the user's User object
//       const user = await clerkClient.users.getUser(userId)

//       res.json({ user })
//   } catch (error) {
//     res.status(500).json({
//       message: error.message,
//     });
//   }

// })
// ===================== !Clerk Test =================================



// ===================== Prisma Test =================================

// Create a user
app.post("/users", async (req, res) => {
  try {
    const { name, email } = req.body;

    const user = await prisma.user.create({
      data: {
        name,
        email,
      },
    });

    res.status(201).json(user);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});


// Get all users
app.get("/users", async (_, res) => {
  try {
    const users = await prisma.user.findMany();

    res.json(users);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});


// Test database connection
app.get("/", (_, res) => {
  res.json({
    message: "Node.js API connected to Neon using Prisma!",
  });
});

// ===================== !Prisma Test =================================


// ==================== Routes =================================
app.use("/api/workspaces", protect, workspaceRoutes);

// ==================== !Routes =================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});