
import { Inngest } from "inngest";
import prisma from "../config/db.js";
import { getOrCreateUser } from "../utils/syncUser.js";

export const inngest = new Inngest({
  id: "project-management",
  eventKey: process.env.INNGEST_EVENT_KEY,
  signingKey: process.env.INNGEST_SIGNING_KEY,
});

// ===============================
// CREATE USER
// ===============================
const syncUserCreation = inngest.createFunction(
  {
    id: "sync-user-from-clerk",
    triggers: [{ event: "clerk/user.created" }],
  },
  async ({ event }) => {
    const data = event.data;

    console.log("Clerk user created event:", data);

    const email =
      data.email_addresses?.find(
        (email) => email.id === data.primary_email_address_id
      )?.email_address || data.email_addresses?.[0]?.email_address;

    if (!data.id || !email) {
      throw new Error(
        `Missing required Clerk user information: id=${data.id}, email=${email}`
      );
    }

    const name = `${data.first_name || ""} ${data.last_name || ""}`.trim();

    await prisma.user.upsert({
      where: {
        id: data.id,
      },
      update: {
        name,
        email,
        image: data.image_url || "",
      },
      create: {
        id: data.id,
        name,
        email,
        image: data.image_url || "",
      },
    });

    console.log("User successfully synced:", data.id);
  }
);

// ===============================
// DELETE USER
// ===============================
const syncUserDeletion = inngest.createFunction(
  {
    id: "deleted-user-with-clerk",
    triggers: [{ event: "clerk/user.deleted" }],
  },
  async ({ event }) => {
    const { data } = event;

    if (!data.id) {
      throw new Error("Missing Clerk user ID");
    }

    await prisma.user.deleteMany({
      where: {
        id: data.id,
      },
    });

    console.log("User successfully deleted:", data.id);
  }
);

// ===============================
// UPDATE USER
// ===============================
const syncUserUpdate = inngest.createFunction(
  {
    id: "updated-user-from-clerk",
    triggers: [{ event: "clerk/user.updated" }],
  },
  async ({ event }) => {
    const { data } = event;

    const email =
      data.email_addresses?.find(
        (email) => email.id === data.primary_email_address_id
      )?.email_address || data.email_addresses?.[0]?.email_address;

    if (!data.id || !email) {
      throw new Error(
        `Missing required Clerk user information: id=${data.id}, email=${email}`
      );
    }

    const name = `${data.first_name || ""} ${data.last_name || ""}`.trim();

    await prisma.user.upsert({
      where: {
        id: data.id,
      },
      update: {
        name,
        email,
        image: data.image_url || "",
      },
      create: {
        id: data.id,
        name,
        email,
        image: data.image_url || "",
      },
    });

    console.log("User successfully updated:", data.id);
  }
);

// ===============================
// CREATE WORKSPACE
// ===============================
const syncWorkspaceCreation = inngest.createFunction(
  {
    id: "sync-workspace-from-clerk",
    triggers: [{ event: "clerk/organization.created" }],
  },
  async ({ event }) => {
    const { data } = event;

    // The owner must exist in our database before the workspace can point to it
    await getOrCreateUser(data.created_by);

    await prisma.workspace.upsert({
      where: { id: data.id },
      update: {
        name: data.name,
        slug: data.slug,
        image_url: data.image_url || "",
      },
      create: {
        id: data.id,
        name: data.name,
        slug: data.slug,
        ownerId: data.created_by,
        image_url: data.image_url || "",
      },
    });

    // Add creator as ADMIN member
    await prisma.workspaceMember.upsert({
      where: {
        userId_workspaceId: {
          userId: data.created_by,
          workspaceId: data.id,
        },
      },
      update: { role: "ADMIN" },
      create: {
        userId: data.created_by,
        workspaceId: data.id,
        role: "ADMIN",
      },
    });

    console.log("Workspace successfully created:", data.id);
  }
);

// ===============================
// UPDATE WORKSPACE
// ===============================
const syncWorkspaceUpdation = inngest.createFunction(
  {
    id: "update-workspace-from-clerk",
    triggers: [{ event: "clerk/organization.updated" }],
  },
  async ({ event }) => {
    const { data } = event;

    await prisma.workspace.upsert({
      where: {
        id: data.id,
      },
      update: {
        name: data.name,
        slug: data.slug,
        image_url: data.image_url || "",
      },
      create: {
        id: data.id,
        name: data.name,
        slug: data.slug,
        ownerId: data.created_by,
        image_url: data.image_url || "",
      },
    });

    console.log("Workspace successfully updated:", data.id);
  }
);

// ===============================
// DELETE WORKSPACE
// ===============================
const syncWorkspaceDeletion = inngest.createFunction(
  {
    id: "delete-workspace-with-clerk",
    triggers: [{ event: "clerk/organization.deleted" }],
  },
  async ({ event }) => {
    const { data } = event;

    await prisma.workspace.delete({
      where: {
        id: data.id,
      },
    });

    console.log("Workspace successfully deleted:", data.id);
  }
);

// ===============================
// CREATE WORKSPACE MEMBER
// ===============================
const syncworkspaceMemberCreation = inngest.createFunction(
  {
    id: "sync-workspace-member-from-clerk",
    triggers: [{ event: "clerk/organizationInvitation.accepted" }],
  },
  async ({ event }) => {
    const { data } = event;

    await getOrCreateUser(data.user_id);

    await prisma.workspaceMember.upsert({
      where: {
        userId_workspaceId: {
          userId: data.user_id,
          workspaceId: data.organization_id,
        },
      },
      update: {},
      create: {
        userId: data.user_id,
        workspaceId: data.organization_id,
        role: String(data.role_name || "")
          .toUpperCase()
          .includes("ADMIN")
          ? "ADMIN"
          : "MEMBER",
      },
    });

    console.log("Workspace member successfully created:", data.user_id);
  }
);

// ===============================
// EXPORT ALL INNGEST FUNCTIONS
// ===============================
export const functions = [
  syncUserCreation,
  syncUserDeletion,
  syncUserUpdate,
  syncWorkspaceCreation,
  syncWorkspaceUpdation,
  syncWorkspaceDeletion,
  syncworkspaceMemberCreation,
];
