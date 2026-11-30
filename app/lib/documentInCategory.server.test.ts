import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@skyscribe-sdk/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@skyscribe-sdk/core")>();
  return { ...actual, fetchPublication: vi.fn(), fetchDocumentBySlug: vi.fn() };
});

import { fetchDocumentBySlug, fetchPublication, NotFoundError } from "@skyscribe-sdk/core";
import type { StandardDocument, StandardPublication } from "@skyscribe-sdk/core";
import { fetchDocumentInCategory, MovedError } from "./documentInCategory.server";

const site = {
  uri: "at://did:plc:owner/site.standard.publication/p",
  name: "Test",
  domain: "test.example.com",
  basePath: "",
  categories: [
    {
      slug: "tech",
      title: "Tech",
      documents: [{ uri: "at://did:plc:owner/site.standard.document/d1", title: "Hello", slug: "hello", coverImageUrl: null, createdAt: "" }],
    },
    { slug: "life", title: "Life", documents: [] },
  ],
} as StandardPublication;
const article = { uri: "at://did:plc:owner/site.standard.document/d1", title: "Hello" } as StandardDocument;

beforeEach(() => {
  vi.mocked(fetchPublication).mockResolvedValue(site);
});

describe("fetchDocumentInCategory", () => {
  it("searches only the URL's Category", async () => {
    vi.mocked(fetchDocumentBySlug).mockResolvedValue(article);
    const result = await fetchDocumentInCategory("a", "u", "tech", "hello", "/blog");
    expect(result.article).toBe(article);
    expect(fetchDocumentBySlug).toHaveBeenCalledWith("a", "u", "hello", { signal: undefined, category: "tech" });
  });

  it("redirects a Document in another Category to its own URL", async () => {
    vi.mocked(fetchDocumentBySlug).mockRejectedValue(new NotFoundError("no"));
    const error = await fetchDocumentInCategory("a", "u", "life", "hello", "/blog").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(MovedError);
    expect((error as MovedError).to).toBe("/blog/tech/hello");
  });

  it("is a plain not-found when no Category has the slug", async () => {
    vi.mocked(fetchDocumentBySlug).mockRejectedValue(new NotFoundError("no"));
    const error = await fetchDocumentInCategory("a", "u", "tech", "missing", "/blog").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundError);
    expect(error).not.toBeInstanceOf(MovedError);
  });

  it("passes other errors through", async () => {
    const down = new Error("PDS down");
    vi.mocked(fetchDocumentBySlug).mockRejectedValue(down);
    await expect(fetchDocumentInCategory("a", "u", "tech", "hello", "")).rejects.toBe(down);
  });
});
