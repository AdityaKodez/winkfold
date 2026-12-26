import catalog from "@winkfold/avatars/catalog";
import { packageName } from "@/lib/avatar-package";
import { LIBRARY_PACKS } from "@/lib/avatar-packs";
import { SITE_URL } from "@/lib/site";

export interface BlogPost {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly publishedAt: string;
  readonly updatedAt: string;
  readonly readingTime: string;
  readonly keywords: readonly string[];
  readonly intro: string;
  readonly sections: readonly {
    readonly title: string;
    readonly paragraphs: readonly string[];
    readonly links?: readonly { readonly label: string; readonly href: string }[];
  }[];
  readonly comparisonTable?: {
    readonly caption: string;
    readonly headers: readonly string[];
    readonly rows: readonly (readonly string[])[];
  };
  readonly codeExamples?: readonly {
    readonly title: string;
    readonly language: "bash" | "tsx" | "html";
    readonly code: string;
  }[];
  readonly faqs: readonly { readonly q: string; readonly a: readonly string[] }[];
  readonly relatedSlugs: readonly string[];
}

const publishDate = "2026-12-26";
const alternatives = "best-dicebear-alternatives";
const selection = "where-to-find-better-avatars";
const server = "deterministic-svg-avatars-react-nextjs";
const api = "free-avatar-url-api-svg-png";
const apiUrl = SITE_URL + "/api/avatar";
const blocksBundleSize = LIBRARY_PACKS.find((pack) => pack.id === "blocks")?.bundleSize;

export const BLOG_POSTS: readonly BlogPost[] = [
  {
    slug: alternatives,
    title: "Best DiceBear Alternatives for React, Next.js & the Web",
    description: "Compare six avatar tools by rendering model, artwork, privacy, licensing, and browser cost, with practical examples for migrating from DiceBear to Winkfold.",
    publishedAt: publishDate,
    updatedAt: publishDate,
    readingTime: "5 min read",
    keywords: ["DiceBear alternatives", "DiceBear React alternative", "deterministic SVG avatars", "avatar API"],
    intro: "DiceBear is a good default when you need configurable, seeded illustrations and can choose between an npm package and an image URL. Don't switch just because another generator has more styles. Switch when your requirements change: you need inline animation, want to avoid a third-party image request, or would rather show a real profile photo.",
    sections: [
      {
        title: "Choose by what you need to ship",
        paragraphs: [
          "For geometric placeholders in an existing React app, Boring Avatars is a straightforward choice: pass a name, a variant, and a palette. For a more character-like portrait with lots of generated combinations, Multiavatar is worth a look. Neither choice requires users to create an account somewhere else.",
          "UI Avatars renders initials from a name, which can make dense lists easier to scan. Gravatar serves user-managed profile photos keyed to an email-derived identifier. That's useful when people already have profiles there; it isn't equivalent to generating a face locally, and an email hash is not a privacy boundary.",
          "Winkfold uses " + catalog.length + " handcrafted SVGs across " + LIBRARY_PACKS.length + " packs. The code and bundled artwork are MIT-licensed. A React client avatar can add cursor eye-tracking and click reactions on supported artwork; the server renderer emits SVG without shipping avatar client JavaScript. The hosted image API is free to use and does not require an API key.",
        ],
        links: [
          { label: "DiceBear style catalog and licenses", href: "https://www.dicebear.com/styles/" },
          { label: "Boring Avatars source", href: "https://github.com/boringdesigners/boring-avatars" },
          { label: "Multiavatar source and license", href: "https://github.com/multiavatar/Multiavatar" },
          { label: "UI Avatars API", href: "https://ui-avatars.com/" },
          { label: "Gravatar developer documentation", href: "https://docs.gravatar.com/" },
        ],
      },
      {
        title: "Compare the actual cost to your page",
        paragraphs: [
          "Measure the route you're shipping, not just the npm tarball. A hosted image URL adds no generator JavaScript but does add an image request. Inline SVG adds HTML and DOM nodes per avatar. The Winkfold server import adds 0 KB of avatar client JavaScript; an interactive client import trades some JavaScript for pointer and click behavior.",
          "As a baseline, on Winkfold's Rolldown minify-and-gzip benchmark, the Blocks client subpath is " + blocksBundleSize + " and the all-pack root import is about 106.4 KiB gzipped, excluding React and separate CSS. Passing a variant to the root import does not remove the other packs. Measure each alternative with the same styles, bundler, and compression settings before drawing conclusions.",
          "Under strict CSP, avoid injecting an inline style block: import the Winkfold stylesheet and set embedStyles={false}. For a hosted image, allow its origin in img-src instead. Check CSP in the browser with your production headers; library policy controls do not configure your application's policy.",
        ],
      },
      {
        title: "Migrate the seed, not the illustration",
        paragraphs: [
          "Start by extracting one helper that builds the current DiceBear URL. Keep the same stable, opaque seed when you switch. The same text won't reproduce the old image in a different generator, so leave user-uploaded photos untouched and consider keeping old URLs for existing accounts if visual recognition matters.",
          "For an image-only migration, replace the URL builder and keep the existing image markup. For a React component migration, use the server import for a non-interactive roster, or a client pack import if pointer effects are a product requirement. Save a pack-qualified avatar ID if a user chooses their artwork manually.",
        ],
      },
    ],
    comparisonTable: {
      caption: "Avatar generators and profile photo services at a glance",
      headers: ["Tool", "How it renders", "Best fit", "Trade-off"],
      rows: [
        ["DiceBear", "Seeded SVG via npm or HTTP API", "Configurable generated artwork", "Review licenses for the individual styles you use"],
        ["Winkfold", "React, RSC, Web Component, or hosted SVG/PNG", "Handcrafted characters with optional animation", "Finite artwork pool; use a pack subpath for smaller client imports"],
        ["Boring Avatars", "Seeded geometric SVG in React", "Simple placeholders with your brand palette", "Geometric patterns rather than illustrated characters"],
        ["Multiavatar", "Seeded SVG from combinable portrait parts", "A large variety of illustrated faces", "Review its license terms for the intended use"],
        ["UI Avatars", "Hosted initials images", "Recognizable placeholders without custom artwork", "Hosted requests; avoid sending names if your privacy policy disallows it"],
        ["Gravatar", "Hosted profile photos by email-derived identifier", "User-managed photos across sites", "Not everyone has a photo; plan a fallback"],
      ],
    },
    codeExamples: [
      {
        title: "Replace a DiceBear image URL without changing your image component",
        language: "tsx",
        code: [
          "export function avatarUrl(publicAvatarId: string) {",
          '  // Before: https://api.dicebear.com/9.x/bottts/svg?seed=...',
          '  const query = new URLSearchParams({ name: publicAvatarId, variant: "blocks", shape: "circle", size: "96" });',
          "  return " + JSON.stringify(apiUrl) + ' + "?" + query.toString();',
          "}",
        ].join("\n"),
      },
      {
        title: "Render the fallback inline in a React Server Component",
        language: "tsx",
        code: [
          'import "' + packageName + '/styles.css";',
          'import { Avatar } from "' + packageName + '/server";',
          "",
          "export function AvatarFallback({ id }: { id: string }) {",
          '  return <Avatar name={id} variant="blocks" shape="circle" size={48} embedStyles={false} role="presentation" />;',
          "}",
        ].join("\n"),
      },
    ],
    faqs: [
      { q: "Will Winkfold render the same face as DiceBear for the same seed?", a: ["No. Both are deterministic for a given configuration, but they map seeds to different artwork. Preserve existing avatars explicitly if you need a visually unchanged migration."] },
      { q: "What is a no-client-JavaScript alternative to the DiceBear API?", a: ["Use Winkfold's hosted URL as an image, or render SVG inline through the server entry point. The latter avoids a separate image request and lets you keep seeds off third-party servers."] },
      { q: "Can I use Winkfold artwork commercially?", a: ["Yes. The bundled SVG artwork and package code are MIT-licensed. Keep the required copyright and license notice when redistributing them."] },
    ],
    relatedSlugs: [selection, server, api],
  },
  {
    slug: selection,
    title: "Where to Find Better Avatars for Your Web App",
    description: "Choose web app avatars that remain legible at small sizes: compare deterministic SVG libraries, image APIs, initials, photo fallbacks, and illustrated packs.",
    publishedAt: publishDate,
    updatedAt: publishDate,
    readingTime: "4 min read",
    keywords: ["web app avatars", "profile picture placeholders", "illustrated avatar packs", "deterministic SVG avatar library"],
    intro: "Start with the job the avatar does. A 24 px face beside a chat message is a recognition cue; a 96 px profile portrait is a place for expression. Uploaded photos, generated illustrations, and initials can all be good choices, but they solve different problems.",
    sections: [
      {
        title: "Pick a fallback that works before onboarding",
        paragraphs: [
          "For an authenticated product, use an uploaded photo when present and a deterministic fallback otherwise. A seeded SVG generator keeps the fallback stable across visits without storing an image. Seed it with an immutable account ID and a pinned preset. If people select their avatar, store an explicit artwork ID and configuration so changing the default doesn't undo the user's choice.",
          "Initials work especially well in small enterprise lists with recognizable names. Decide what happens for single-word names, scripts without word spaces, and identical initials. An identicon instead turns a stable identifier into a pattern, which fits anonymous or developer-oriented products; test whether two patterns look different at your smallest size.",
          "For a CMS, status page, or marketing email that only accepts an image URL, a hosted API is the shortest integration. For internal tools or privacy-sensitive profiles, render locally or serve pre-generated assets. Sending a seed in a public URL means it may appear in logs, so prefer a public avatar key over an email or internal customer ID.",
        ],
      },
      {
        title: "Find a pack that fits your interface",
        paragraphs: [
          "Illustrated packs create a consistent visual language. Winkfold's library has " + LIBRARY_PACKS.length + " packs and " + catalog.length + " avatars, with pack-qualified IDs you can pin or use as a starting point for your own look.",
          "For dense UI, try Blots' minimal ink faces, Blocks' geometric portraits, or Stamps' bold cutout expressions. For editorial profiles, compare Profiles' illustrated portraits, Doodles' hand-drawn characters, Bloom's botanical faces, and Bauhaus' geometric cutouts. Pixels fits retro communities, games, and leaderboards. Check the silhouette in a circle as well as with the character's default shape.",
          "Before choosing an illustrated pack, check whether the art license permits your intended use and redistribution. Winkfold's bundle includes MIT-licensed SVG artwork; third-party art packs may have different terms from the code that renders them.",
        ],
      },
      {
        title: "Run a five-minute design review at real sizes",
        paragraphs: [
          "Mock up six users at 24, 40, and 96 px. Include two visually similar seed results, a missing photo, a long name, and an active or unread state. Check contrast against light and dark surfaces, small-size legibility, circle crops, and whether the avatars steal attention from the content.",
          "If a name already appears next to the avatar, a decorative image with empty alt text avoids announcing it twice. If the avatar is the only profile control, give the control an accessible name that describes the action and person. Don't make motion or hover the only way to tell users apart; honor reduced-motion preferences.",
          "Finally, inspect a real list in DevTools. Compare repeated inline SVG markup with cached image URLs at the density your product uses. Take external request cost and client hydration into account rather than picking the smallest standalone test image.",
        ],
      },
    ],
    comparisonTable: {
      caption: "Where to get avatars by constraint",
      headers: ["Approach", "Use it when", "Watch for"],
      rows: [
        ["Deterministic SVG library", "You own the app render pipeline and need a stable fallback", "HTML or JS payload, depending on the renderer"],
        ["Hosted avatar URL API", "Your publishing surface only takes an image URL", "External availability and data in URLs"],
        ["Initials or identicons", "Recognition or anonymity matters more than portrait detail", "Repeated initials or very similar small patterns"],
        ["Illustrated packs", "You want recognizable characters and a consistent art style", "Licensing, contrast, and finite choices"],
      ],
    },
    faqs: [
      { q: "What should I use for users without a profile picture?", a: ["Use a stable, local fallback such as initials or a deterministic SVG. Keep the same fallback across lists and profile screens so it remains recognizable."] },
      { q: "Are SVG avatars always better than PNG?", a: ["Not always. SVG stays crisp at different web sizes; PNG is generally a better choice for email and social previews. Test the output on the surface where people will see it."] },
      { q: "How can I avoid repeated faces in a team list?", a: ["Use Winkfold's group deduplication for a visible stack or store explicit assignments when faces must stay fixed. There are finitely many faces and colors, so stable seeding does not guarantee uniqueness."] },
    ],
    relatedSlugs: [alternatives, server, api],
  },
  {
    slug: server,
    title: "Deterministic SVG Avatars in React & Next.js App Router (Zero Client JS)",
    description: "Render stable, name- or ID-seeded SVG avatars in Server Components, load shared CSS for strict CSP, and handle collisions in an avatar group.",
    publishedAt: publishDate,
    updatedAt: publishDate,
    readingTime: "5 min read",
    keywords: ["deterministic SVG avatars", "React Server Component avatar", "Next.js avatar without client JavaScript", "strict CSP React SVG"],
    intro: "A fallback avatar can be a pure rendering decision. Pass a stable seed to Winkfold in a React Server Component, and Next.js can deliver the SVG with the rest of the page. There's no avatar component to hydrate and no hosted image request to wait for.",
    sections: [
      {
        title: "Keep the seed separate from the display name",
        paragraphs: [
          "The name prop accepts a name, email, or arbitrary string. A display name is convenient for a demo, but changing the name can change the face. An immutable ID survives renames. Avoid passing a raw email to public image URLs or SVG titles; if the avatar sits next to a name, use title={false} and make the SVG decorative.",
          "Hold the pack, palette, and season constant when visual stability matters. An automatic seasonal edition intentionally changes artwork as the calendar changes, and cached pages only pick it up when regenerated. For a user-selected portrait, persist a pack-qualified ID such as blocks/bright-eyed rather than relying on a seed to preserve a particular illustration.",
        ],
      },
      {
        title: "Keep the avatar on the server and load CSS once",
        paragraphs: [
          "Install " + packageName + " and import Avatar or AvatarGroup from " + packageName + "/server in a module without a use client directive. Import the shared package stylesheet in the layout that owns your avatar UI and pass embedStyles={false} to avoid injecting inline style blocks. This does not remove style attributes: the renderer uses them for presentation, and AvatarGroup also uses them for spacing and rings. If your policy blocks all style attributes, test the result or use the image API with your own layout CSS and an allowed img-src origin.",
          "Zero client JS here means zero JavaScript from the server avatar component, not zero JavaScript for your entire Next.js page. SVG and CSS can provide motion without hydration. For cursor-following eyes or client event handlers, use a separate client island and a pack import; don't move your whole roster into a Client Component just for one interactive badge.",
          "For large lists, measure the transmitted HTML, not just the JS bundle. Many inline SVGs can cost more than a few cached image requests. The server renderer fits small stacks and profile headers; a cached URL or pagination can make more sense for hundreds of rows.",
        ],
      },
      {
        title: "Handle collisions deliberately in avatar groups",
        paragraphs: [
          "AvatarGroup can show a capped stack with max. Use avoidDuplicates to try another face when visible generated members share a character and color. It does not change pinned avatar IDs or photos, and it cannot guarantee unique results once the pool is exhausted.",
          "Deduplication depends on visible member order, so a reordered stack can choose different alternates. If assignments must survive reorderings or be identical on other screens, use stable account IDs with assignAvatars on the server, store the results, and render those explicit assignments.",
        ],
      },
    ],
    codeExamples: [
      { title: "Install the package", language: "bash", code: "npm install " + packageName },
      {
        title: "Single avatar and deduplicated stack in an App Router Server Component",
        language: "tsx",
        code: [
          'import "' + packageName + '/styles.css";',
          'import { Avatar, AvatarGroup } from "' + packageName + '/server";',
          "",
          "type Member = { id: string; displayName: string };",
          "",
          "export function MemberBadge({ member }: { member: Member }) {",
          "  return (",
          "    <span>",
          '      <Avatar name={member.id} variant="blocks" size={40} shape="circle"',
          '        role="presentation" title={false} embedStyles={false} />',
          "      {member.displayName}",
          "    </span>",
          "  );",
          "}",
          "",
          "export function TeamStack({ members }: { members: Member[] }) {",
          "  return (",
          '    <AvatarGroup names={members.map((member) => ({ name: member.id, title: member.displayName }))}',
          '      avoidDuplicates max={5} variant="blocks" size={36} shape="circle" embedStyles={false} />',
          "  );",
          "}",
        ].join("\n"),
      },
    ],
    faqs: [
      { q: "Can I seed an SVG avatar with an email address?", a: ["The name prop accepts email strings, but an opaque account ID is usually a better seed. A hosted URL or SVG title can expose the original value, and an email can change."] },
      { q: "Do I need unsafe-inline in my CSP?", a: ["Not for the server avatar's injected styles if you set embedStyles={false} and load the package CSS as an allowed stylesheet. Your app and other dependencies may have separate CSP requirements."] },
      { q: "Does avoidDuplicates give every account a permanent avatar?", a: ["No. It is a collision-avoidance option for the rendered group. Persist explicit assignments if you need the same faces across different rosters or orderings."] },
    ],
    relatedSlugs: [api, selection, alternatives],
  },
  {
    slug: api,
    title: "Free Avatar URL API: Deterministic SVG & PNG Avatars for Emails, OG Images & Any Stack",
    description: "Use Winkfold's free avatar URL API to embed seeded SVGs or PNGs in any stack, with examples for HTML, email, social cards, and Web Components.",
    publishedAt: publishDate,
    updatedAt: publishDate,
    readingTime: "5 min read",
    keywords: ["free avatar URL API", "deterministic avatar API", "SVG avatar API", "PNG avatars for email", "Open Graph avatar"],
    intro: "If a tool can load an HTTPS image, it can use a Winkfold avatar. The free endpoint returns SVG by default or PNG with format=png. It needs no API key or SDK, so it works in a Rails template, an email builder, or a server-generated social card.",
    sections: [
      {
        title: "Build a deterministic URL",
        paragraphs: [
          "Call " + apiUrl + " with name set to a public avatar key and variant set to a pack such as blocks. Add shape and size when you want a predictable crop and dimensions. The endpoint defaults to 64 px and clamps sizes to 16–512 px. Use avatar=blocks/bright-eyed instead of relying on the seed to pick a specific face.",
          "Build the query with URLSearchParams rather than interpolating user input. HTML-escape the resulting URL if you write it directly into an HTML template. Don't send personal email addresses, access tokens, or sensitive account IDs: public image URLs can be copied, forwarded, logged, and cached.",
          "Keep query parameters stable for repeat requests. The endpoint returns cache headers and an ETag and can respond with 304 to a matching revalidation request. If you use season=auto, the URL can show different artwork over time; use an explicit season or omit the parameter for assets that should stay consistent.",
        ],
      },
      {
        title: "Use PNG for emails and social cards",
        paragraphs: [
          "Many email clients and social crawlers are more reliable with PNG than SVG. Request format=png and use an absolute HTTPS URL. In an email displaying a 48 px avatar, request a 96 px PNG for sharper rendering on high-density screens, then set the display width and height explicitly. Include alt text for meaningful images and assume some clients will block images.",
          "For social previews, the API returns a square avatar, not a full-width Open Graph card. Use the PNG as an input to your card renderer, place it in a layout with the title and sufficient contrast, and publish the finished image at an absolute URL in og:image. Social crawlers may keep their own cached copy even after you change the source avatar.",
        ],
      },
      {
        title: "Use a Web Component for interaction outside React",
        paragraphs: [
          "An img element is the right choice when there is no JavaScript or you only need a picture. It won't give the host page component-level cursor tracking or click reactions. On a Vue, Svelte, Astro, or plain HTML site, install " + packageName + " and import the Web Component registration in a bundled browser entry.",
          "Then render winkfold-avatar with the same seed, variant, shape, and size. For unbundled HTML you need an import map or a browser-resolvable module URL; a bare npm specifier alone won't work. Keep the Web Component out of email markup and social metadata, where the consumer cannot be expected to run your script.",
        ],
      },
    ],
    codeExamples: [
      {
        title: "SVG on the web, PNG in an email",
        language: "html",
        code: [
          '<img src="' + apiUrl + '?name=public-avatar-481&amp;variant=blocks&amp;shape=circle&amp;size=48"',
          '     alt="" width="48" height="48">',
          "",
          '<img src="' + apiUrl + '?name=public-avatar-481&amp;variant=blocks&amp;shape=circle&amp;size=96&amp;format=png"',
          '     alt="" width="48" height="48">',
        ].join("\n"),
      },
      {
        title: "Interactive avatar on a non-React site with a bundler",
        language: "html",
        code: [
          '<script type="module">',
          '  import "' + packageName + '/web/register";',
          "</script>",
          "",
          '<winkfold-avatar name="public-avatar-481" variant="blocks" shape="circle" size="48" interactive>',
          "</winkfold-avatar>",
        ].join("\n"),
      },
    ],
    faqs: [
      { q: "Is the Winkfold avatar API free and does it need a key?", a: ["It's free to use and no API key is required. If uptime or long-term asset retention is critical, render and serve the assets yourself instead of depending on live third-party requests."] },
      { q: "What do I append to get a PNG avatar?", a: ["Add &format=png to a URL that already has query parameters (or ?format=png when it's the first parameter). PNG output is static."] },
      { q: "Can I use the avatar URL as my Open Graph image?", a: ["You can use an absolute PNG URL for a square preview, but a composed social card is better when you need a title, branding, or a wider layout. Render the avatar into the card and link to the finished image."] },
    ],
    relatedSlugs: [server, selection, alternatives],
  },
];

export function findBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}
