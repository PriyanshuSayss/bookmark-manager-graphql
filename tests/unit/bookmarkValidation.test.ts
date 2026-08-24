import { describe, it, expect } from "vitest";
import { GraphQLError } from "graphql";
import {
  validateTitle,
  validateUrl,
  validateFolderName,
} from "../../src/validation/bookmarkValidation.js";

describe("validateTitle", () => {
  it("returns trimmed title for valid input", () => {
    expect(validateTitle("  My Bookmark  ")).toBe("My Bookmark");
  });

  it("accepts a title with no extra whitespace", () => {
    expect(validateTitle("GitHub")).toBe("GitHub");
  });

  it("throws GraphQLError for empty string", () => {
    expect(() => validateTitle("")).toThrow(GraphQLError);
    expect(() => validateTitle("")).toThrow("Bookmark title cannot be empty");
  });

  it("throws GraphQLError for whitespace-only string", () => {
    expect(() => validateTitle("   ")).toThrow(GraphQLError);
    expect(() => validateTitle("   ")).toThrow("Bookmark title cannot be empty");
  });

  it("throws GraphQLError for tab/newline-only string", () => {
    expect(() => validateTitle("\t\n")).toThrow("Bookmark title cannot be empty");
  });
});

describe("validateUrl", () => {
  it("accepts a valid http URL", () => {
    expect(validateUrl("http://example.com")).toBe("http://example.com");
  });

  it("accepts a valid https URL", () => {
    expect(validateUrl("https://github.com/user/repo")).toBe(
      "https://github.com/user/repo"
    );
  });

  it("accepts a URL with port and path", () => {
    expect(validateUrl("https://example.com:8080/path?q=1")).toBe(
      "https://example.com:8080/path?q=1"
    );
  });

  it("throws GraphQLError for malformed URL", () => {
    expect(() => validateUrl("not-a-url")).toThrow(GraphQLError);
    expect(() => validateUrl("not-a-url")).toThrow("Invalid bookmark URL");
  });

  it("throws GraphQLError for empty string", () => {
    expect(() => validateUrl("")).toThrow("Invalid bookmark URL");
  });

  it("throws GraphQLError for ftp protocol", () => {
    expect(() => validateUrl("ftp://files.example.com")).toThrow(
      "Invalid bookmark URL"
    );
  });

  it("throws GraphQLError for javascript protocol", () => {
    expect(() => validateUrl("javascript:alert(1)")).toThrow(
      "Invalid bookmark URL"
    );
  });

  it("throws GraphQLError for file protocol", () => {
    expect(() => validateUrl("file:///etc/passwd")).toThrow(
      "Invalid bookmark URL"
    );
  });
});

describe("validateFolderName", () => {
  it("returns trimmed name for valid input", () => {
    expect(validateFolderName("  Dev Links  ")).toBe("Dev Links");
  });

  it("throws GraphQLError for empty name", () => {
    expect(() => validateFolderName("")).toThrow(GraphQLError);
    expect(() => validateFolderName("")).toThrow("Folder name cannot be empty");
  });

  it("throws GraphQLError for whitespace-only name", () => {
    expect(() => validateFolderName("   ")).toThrow(
      "Folder name cannot be empty"
    );
  });
});
