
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
    const email = data.email_addresses?.find(
      (email) => email.id === data.primary_email_address_id
    )?.email_address || data.email_addresses?.[0]?.email_address;

    if (!data.id || !email) {
      throw new Error(
        `Missing required Clerk user information: id=${data.id}, email=${email}`
      );
    }

    const name = `${data.first_name || ""} ${
      data.last_name || ""
    }`.trim();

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
  }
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
  }
);

// Update user
const syncUserUpdate = inngest.createFunction(
  {
    id: "updated-user-from-clerk",
    triggers: [{ event: "clerk/user.updated" }],
  },
  async ({ event }) => {
    const { data } = event;

    const email = data.email_addresses?.find(
      (email) => email.id === data.primary_email_address_id
    )?.email_address || data.email_addresses?.[0]?.email_address;

    if (!data.id || !email) {
      throw new Error(
        `Missing required Clerk user information: id=${data.id}, email=${email}`
      );
    }

    const name = `${data.first_name || ""} ${
      data.last_name || ""
    }`.trim();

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
  }
);

export const functions = [
  syncUserCreation,
  syncUserDeletion,
  syncUserUpdate,
];
