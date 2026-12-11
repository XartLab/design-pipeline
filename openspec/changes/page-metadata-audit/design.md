# Design

Both checks run inside `auditPage` and read `document.head` only; nothing is clicked or changed.

`audit.page-metadata` (required, one item per rule evaluated):

- exactly one `<title>` element in the document, with non-blank text;
- at most one each of `meta[name=description]`, `link[rel~=canonical]`, `meta[name=robots]`;
- a present description has non-blank `content` without `<` or `>` (plain text);
- a present canonical has a non-blank `href`;
- every `script[type="application/ld+json"]` parses with `JSON.parse`;
- one `link[rel~=icon]` with a non-blank `href` (`shortcut icon` counts, `apple-touch-icon` alone does not).

`audit.share-card` (optional; `declare.metadata = { "shareable": true }`; any other value is a contract error):

- description present; canonical present and an absolute http(s) URL;
- `og:title`, `og:description`, `og:type`, `og:image`, `og:url` present with non-blank content, each once;
- `og:image` an absolute http(s) URL; `og:url` equals the canonical after URL normalisation;
- `twitter:card` present; `link[rel=apple-touch-icon]` present.

A finding names the tag (selector of the element, or `head` when it is missing), what was expected and
what was read. Each finding has a fix text. The audit makes no request, so image dimensions, icon
files and manifests are not read; they stay review rows.

## Compatibility

`audit.page-metadata` is required, so every page audited by `verify interaction` now needs a title
and an icon link. Fixtures and the web scaffold are updated in the same change.
