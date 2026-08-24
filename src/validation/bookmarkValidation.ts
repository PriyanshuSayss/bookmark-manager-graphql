import { GraphQLError } from "graphql";

/**
 * Validates and trims a bookmark title.
 * Throws a GraphQLError if the title is empty or whitespace-only.
 */
export function validateTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    throw new GraphQLError("Bookmark title cannot be empty");
  }
  return trimmed;
}

/**
 * Validates a bookmark URL.
 * Uses the URL API; only allows http and https protocols.
 * Throws a GraphQLError if the URL is invalid.
 */
export function validateUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new GraphQLError("Invalid bookmark URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new GraphQLError("Invalid bookmark URL");
  }

  return url;
}

/**
 * Validates a folder name.
 * Throws a GraphQLError if the name is empty or whitespace-only.
 */
export function validateFolderName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new GraphQLError("Folder name cannot be empty");
  }
  return trimmed;
}
