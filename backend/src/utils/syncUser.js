import { clerkClient } from "@clerk/express";
import prisma from "../config/db.js";

// The Clerk user id is stored as the User id.
// Create the local user row when the Clerk user exists but our database has no row yet.
export const getOrCreateUser = async (clerkId) => {
  if (!clerkId) return null;

  const existingUser = await prisma.user.findUnique({
    where: { id: clerkId },
  });

  if (existingUser) return existingUser;

  const clerkUser = await clerkClient.users.getUser(clerkId);

  const email =
    clerkUser.emailAddresses.find(
      (item) => item.id === clerkUser.primaryEmailAddressId,
    )?.emailAddress || clerkUser.emailAddresses[0]?.emailAddress;

  if (!email) {
    throw new Error(`Clerk user ${clerkId} has no email address`);
  }

  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    clerkUser.username ||
    email;

  return prisma.user.upsert({
    where: { id: clerkId },
    update: { name, email, image: clerkUser.imageUrl || "" },
    create: {
      id: clerkId,
      name,
      email,
      image: clerkUser.imageUrl || "",
    },
  });
};
