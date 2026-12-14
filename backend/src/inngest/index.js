import { Inngest } from "inngest";
import prisma from "../config/db.js";

export const inngest = new Inngest({
  id: "project-management",
  eventKey: process.env.INNGEST_EVENT_KEY,
  signingKey: process.env.INNGEST_SIGNING_KEY,
});

// Create user
const syncUserCreation = inngest.createFunction(
  {
    id: "sync-user-from-clerk",
    triggers: [{ event: "clerk/user.created" }],
  },
  async ({ event }) => {
    const data = event.data;

    console.log("Clerk user created event:", data);

    // Extract user information
    const email =
      data.email_addresses?.find(
        (email) => email.id === data.primary_email_address_id,
      )?.email_address || data.email_addresses?.[0]?.email_address;

    if (!data.id || !email) {
      throw new Error(
        `Missing required Clerk user information: id=${data.id}, email=${email}`,
      );
    }

    const name = `${data.first_name || ""} ${data.last_name || ""}`.trim();

    // Create or update user
    await prisma.user.upsert({
      where: {
        id: data.id,
      },
      update: {
        name,
        email,
        image: data.image_url || null,
      },
      create: {
        id: data.id,
        name,
        email,
        image: data.image_url || null,
      },
    });

    console.log("User successfully synced:", data.id);
  },
);

// Delete user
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
  },
);

// Update user
const syncUserUpdate = inngest.createFunction(
  {
    id: "updated-user-from-clerk",
    triggers: [{ event: "clerk/user.updated" }],
  },
  async ({ event }) => {
    const { data } = event;

    const email =
      data.email_addresses?.find(
        (email) => email.id === data.primary_email_address_id,
      )?.email_address || data.email_addresses?.[0]?.email_address;

    if (!data.id || !email) {
      throw new Error(
        `Missing required Clerk user information: id=${data.id}, email=${email}`,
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
        image: data.image_url || null,
      },
      create: {
        id: data.id,
        name,
        email,
        image: data.image_url || null,
      },
    });

    console.log("User successfully updated:", data.id);
  },
);

// Inngest Function to save workspace data to a database
const syncWorkspaceCreation = inngest.createFunction(
  { id: "sync-workspace-from-clerk" },
  { event: "clerk/organization.created" },
  async ({ event }) => {
    const { data } = event;
    await prisma.workspace.create({
      data: {
        id: data.id,
        name: data.name,
        slug: data.slug,
        ownerId: data.created_by,
        image_url: data.image_url,
      },
    });

    // Add creator as ADMIN member
    await prisma.workspaceMember.create({
      data: {
        userId: data.created_by,
        workspaceId: data.id,
        role: "ADMIN",
      },
    });
  },
);

// Inngest Function to update workspace data in database
const syncWorkspaceUpdation = inngest.createFunction(
  { id: "update-workspace-from-clerk" },
  { event: "clerk/organization.updated" },
  async ({ event }) => {
    const { data } = event;
    await prisma.workspace.update({
      where: {
        id: data.id,
      },
      data: {
        name: data.name,
        slug: data.slug,
        image_url: data.image_url,
      },
    });
  },
);

// Inngest Function to delete workspace from database
const syncWorkspaceDeletion = inngest.createFunction(
  { id: "delete-workspace-with-clerk" },
  { event: "clerk/organization.deleted" },
  async ({ event }) => {
    const { data } = event;
    await prisma.workspace.delete({
      where: {
        id: data.id,
      },
    });
  },
);

// Inngest Function to save workspace member data to a database
const syncworkspaceMemberCreation = inngest.createFunction(
  { id: "sync-workspace-member-from-clerk" },
  { event: "clerk/organizationInvitation.accepted" },
  async ({ event }) => {
    const { data } = event;
    await prisma.workspaceMember.create({
      data: {
        userId: data.user_id,
        workspaceId: data.organization_id,
        role: String(data.role_name).toUpperCase(),
      },
    });
  },
);

export const functions = [
  syncUserCreation,
  syncUserDeletion,
  syncUserUpdate,
  syncWorkspaceCreation,
  syncWorkspaceUpdation,
  syncWorkspaceDeletion,
  syncworkspaceMemberCreation,
];
