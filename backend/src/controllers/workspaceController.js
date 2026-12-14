import { getAuth } from "@clerk/express";
import prisma from "../config/db.js";
import { getOrCreateUser } from "../utils/syncUser.js";

// Get all workspaces for the authenticated user
export const getUserWorkspaces = async (req, res) => {
  try {
    const { userId: clerkId } = getAuth(req);

    // Find the current user in our database
    // The Clerk user id is stored as the User id
    const currentUser = await getOrCreateUser(clerkId);

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found in database",
      });
    }

    const workspaces = await prisma.workspace.findMany({
      where: {
        members: {
          some: {
            userId: currentUser.id,
          },
        },
      },
      include: {
        members: {
          include: {
            user: true,
          },
        },
        projects: {
          include: {
            tasks: {
              include: {
                assignee: true,
                comments: {
                  include: {
                    user: true,
                  },
                },
              },
            },
            members: {
              include: {
                user: true,
              },
            },
          },
        },
        owner: true,
      },
    });

    return res.status(200).json({ workspaces });
  } catch (error) {
    console.error("Get workspaces error:", error);

    return res.status(500).json({
      message: "Failed to fetch workspaces",
    });
  }
};

// Add member to workspace
export const addMember = async (req, res) => {
  try {
    const { userId: clerkId } = getAuth(req);
    const { email, role, workspaceId, message } = req.body;

    // Validate required fields
    if (!email || !workspaceId || !role) {
      return res.status(400).json({
        message: "Missing required parameters",
      });
    }

    // Validate role
    if (!["ADMIN", "MEMBER"].includes(role)) {
      return res.status(400).json({
        message: "Invalid role",
      });
    }

    // Find current authenticated user
    const currentUser = await getOrCreateUser(clerkId);

    if (!currentUser) {
      return res.status(404).json({
        message: "Current user not found",
      });
    }

    // Find user to add
    const userToAdd = await prisma.user.findUnique({
      where: { email },
    });

    if (!userToAdd) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Find workspace
    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        members: true,
      },
    });

    if (!workspace) {
      return res.status(404).json({
        message: "Workspace not found",
      });
    }

    // Check whether current user is an ADMIN
    const isAdmin = workspace.members.some(
      (member) => member.userId === currentUser.id && member.role === "ADMIN",
    );

    if (!isAdmin) {
      return res.status(403).json({
        message: "You do not have admin privileges",
      });
    }

    // Check whether the target user is already a member
    const existingMember = workspace.members.some(
      (member) => member.userId === userToAdd.id,
    );

    if (existingMember) {
      return res.status(409).json({
        message: "User is already a member",
      });
    }

    // Add member
    const member = await prisma.workspaceMember.create({
      data: {
        userId: userToAdd.id,
        workspaceId,
        role,
        message,
      },
      include: {
        user: true,
      },
    });

    return res.status(201).json({
      member,
      message: "Member added successfully",
    });
  } catch (error) {
    console.error("Add member error:", error);

    return res.status(500).json({
      message: "Failed to add member",
    });
  }
};
