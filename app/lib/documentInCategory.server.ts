import { fetchDocumentBySlug, fetchPublication, findDocumentRef, NotFoundError } from "@skyscribe-sdk/core";
import type { StandardDocument, StandardPublication } from "@skyscribe-sdk/core";

/** The article lives in another Category: answer with a redirect to it. */
export class MovedError extends NotFoundError {
  constructor(public readonly to: string) {
    super(`Document moved to ${to}`);
    this.name = "MovedError";
  }
}

/**
 * The Document a /<category>/<slug> URL names, with its Publication.
 * Only that Category is searched, and the owner's own Document wins a
 * shared slug (SDK ADR 0006). A slug that lives in another Category
 * throws MovedError with its real path, so old links keep working; no
 * match at all throws NotFoundError.
 */
export async function fetchDocumentInCategory(
  author: string,
  publicationUrl: string,
  category: string,
  slug: string,
  pathPrefix: string,
  signal?: AbortSignal,
): Promise<{ article: StandardDocument; site: StandardPublication }> {
  const [found, site] = await Promise.all([
    fetchDocumentBySlug(author, publicationUrl, slug, { signal, category }).catch((error: unknown) => error),
    fetchPublication(author, publicationUrl, signal),
  ]);
  if (found instanceof NotFoundError) {
    const ref = findDocumentRef(site, slug);
    const home = ref && site.categories.find((c) => c.documents.includes(ref));
    if (ref && home) throw new MovedError(`${pathPrefix}/${home.slug}/${ref.slug ?? slug}`);
    throw found;
  }
  if (found instanceof Error) throw found;
  return { article: found as StandardDocument, site };
}
