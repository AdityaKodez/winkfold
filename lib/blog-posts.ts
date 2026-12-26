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
    description: "Compare DiceBear, Winkfold, Boring Avatars, Multiavatar, UI Avatars, and Gravatar. See what each one ships to the browser and how to switch.",
    publishedAt: publishDate,
    updatedAt: publishDate,
    readingTime: "5 min read",
    keywords: ["DiceBear alternatives", "DiceBear React alternative", "deterministic SVG avatars", "avatar API"],
    intro: "Already using DiceBear and happy with the artwork? Keep it. You get configurable, seeded illustrations from an npm package or an image URL. It's worth looking elsewhere if you want inline animation, don't want to call a third-party service, or need real profile photos instead.",
    sections: [
      {
        title: "Which avatar tool should you use?",
        paragraphs: [
          "For simple geometric placeholders in React, pass Boring Avatars a name, variant, and palette. Try Multiavatar if you'd rather have portraits made from lots of combinations of eyes, hair, and other features. Neither asks your users to sign up for another service.",
          "UI Avatars turns names into initials, which are handy in a dense list. Gravatar looks up profile photos using an identifier derived from an email. That works well when your users already have Gravatar profiles. It's still a lookup, not a locally generated avatar, and hashing an email doesn't make it private.",
          "Winkfold comes with " + catalog.length + " hand-drawn SVGs across " + LIBRARY_PACKS.length + " packs. The code and bundled art are MIT-licensed. Some characters can track the cursor or react to a click in React. If you just want SVG, use the server renderer without shipping avatar JavaScript, or use the free image API without a key.",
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
        title: "Measure the page, not the package",
        paragraphs: [
          "A hosted image adds a request but no generator JavaScript. Inline SVG adds HTML and DOM nodes for every face. The Winkfold server import adds 0 KB of avatar client JavaScript. The client import is for when pointer tracking and click reactions are worth the extra JS.",
          "In Winkfold's Rolldown benchmark, the Blocks client import is " + blocksBundleSize + " and the root import is about 106.4 KiB gzipped. Neither number includes React or separate CSS. Setting a variant on the root import doesn't cut the other packs out of the bundle. To compare with another library, use the same bundler, styles, and compression.",
          "With a strict CSP, import the Winkfold stylesheet and set embedStyles={false} so the avatar doesn't inject a style block. For a hosted image, allow the image origin in img-src instead. Test with your production headers. The avatar options don't set your site's policy.",
        ],
      },
      {
        title: "Migrate the seed, not the illustration",
        paragraphs: [
          "Put the DiceBear URL in one helper before you swap it out. Reuse the same stable, opaque seed, but expect a different face. Leave uploaded photos alone, and consider keeping old avatar URLs for existing accounts if people recognize each other by those faces.",
          "If you already render an image, change the helper and leave your markup alone. In React, use the server import for a roster that doesn't need pointer effects, or a client pack import if it does. If a user picks their own face, save the full avatar ID, including the pack.",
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
      { q: "Will Winkfold render the same face as DiceBear for the same seed?", a: ["No. Each generator gives you a consistent result with the same settings, but they use different artwork. Keep the old images if the switch needs to be invisible to users."] },
      { q: "What is a no-client-JavaScript alternative to the DiceBear API?", a: ["Use a Winkfold image URL or render inline SVG with the server import. Inline SVG skips the separate image request and keeps seeds off third-party servers."] },
      { q: "Can I use Winkfold artwork commercially?", a: ["Yes. The bundled SVG artwork and package code are MIT-licensed. Keep the required copyright and license notice when redistributing them."] },
    ],
    relatedSlugs: [selection, server, api],
  },
  {
    slug: selection,
    title: "Where to Find Better Avatars for Your Web App",
    description: "Find avatars that work at small sizes. Compare deterministic SVG libraries, hosted image APIs, initials, photo fallbacks, and illustrated packs.",
    publishedAt: publishDate,
    updatedAt: publishDate,
    readingTime: "4 min read",
    keywords: ["web app avatars", "profile picture placeholders", "illustrated avatar packs", "deterministic SVG avatar library"],
    intro: "At 24 px in a chat thread, you just need to know who's talking. At 96 px on a profile page, a face has room for some detail. Try photos, illustrations, and initials at the size they'll actually show up before you pick one.",
    sections: [
      {
        title: "What shows up before someone uploads a photo?",
        paragraphs: [
          "Show the uploaded photo when you have one. Otherwise, seed an SVG with a stable account ID and keep the preset fixed. It can show the same face every visit without storing an image. If someone picks a face, save the artwork ID and settings so changing the default doesn't change their pick.",
          "Initials work well in a small list where you know the names. Check single-word names, scripts that don't use spaces between words, and people with the same initials. For an anonymous profile, try an identicon, which turns a stable identifier into a pattern. Can you tell two patterns apart at your smallest size?",
          "If your CMS, status page, or email builder only takes an image URL, a hosted API is the quickest way to get a face on the page. Use a public avatar key, since URLs can end up in logs. If you don't want profile data leaving your app, generate the images locally and serve them yourself.",
        ],
      },
      {
        title: "Find a pack that fits your interface",
        paragraphs: [
          "Working with one illustrated pack helps the faces look like they belong together. Winkfold has " + catalog.length + " avatars across " + LIBRARY_PACKS.length + " packs. If you find a face you like, save its ID with the pack name to keep using that exact artwork.",
          "For a crowded UI, start with Blots' ink faces, Blocks' geometric portraits, or Stamps' bold cutouts. For profile pages, try Profiles' portraits, Doodles' hand-drawn faces, Bloom's botanical characters, or Bauhaus' geometric cutouts. Pixels is a good fit for a game or retro leaderboard. Try both the default shape and a circle crop before you commit.",
          "Check the artwork license, not just the library license. Winkfold ships its SVGs under MIT. Other packs can set different terms for using or redistributing the art.",
        ],
      },
      {
        title: "Run a five-minute design review at real sizes",
        paragraphs: [
          "Try six users at 24, 40, and 96 px. Add two similar faces, a missing photo, a long name, and an unread or active state. Check circle crops and contrast in both themes. At 24 px, can you still tell who's who without the faces pulling attention away from the content?",
          "If the name is next to a decorative avatar, give the image empty alt text so a screen reader doesn't say it twice. If the avatar is the only way to open a profile, name the control (for example, “Open Ada's profile”). Don't rely on hover or movement alone, and respect reduced-motion settings.",
          "Open a real list in DevTools. Compare a page full of inline SVGs with the same list using cached image URLs. Count the external requests and check how much code the list needs to hydrate. A tiny standalone image doesn't tell you how either version behaves on the page.",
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
      { q: "Are SVG avatars always better than PNG?", a: ["No. SVG stays sharp when resized on the web. For email and social previews, start with PNG and test where people will actually see it."] },
      { q: "How can I avoid repeated faces in a team list?", a: ["Try Winkfold's group deduplication for the visible stack. Store explicit assignments if faces need to stay put. There are only so many faces and colors, so a stable seed doesn't guarantee a unique portrait."] },
    ],
    relatedSlugs: [alternatives, server, api],
  },
  {
    slug: server,
    title: "Deterministic SVG Avatars in React & Next.js App Router (Zero Client JS)",
    description: "Render seeded SVG avatars in Next.js with zero avatar client JS. Load shared CSS for strict CSP and avoid repeated faces in a stack.",
    publishedAt: publishDate,
    updatedAt: publishDate,
    readingTime: "5 min read",
    keywords: ["deterministic SVG avatars", "React Server Component avatar", "Next.js avatar without client JavaScript", "strict CSP React SVG"],
    intro: "Give Winkfold a seed in a React Server Component and it renders an inline SVG. Next.js sends the face with the HTML. No avatar JS to hydrate and no extra image request.",
    sections: [
      {
        title: "Keep the seed separate from the display name",
        paragraphs: [
          "The name prop takes a name, email, or any other string. A name is fine in a demo, but a rename can give someone a new face. Use a stable ID in your app. Keep raw emails out of public image URLs and SVG titles. If the person's name is right there, set title={false} and make the SVG decorative.",
          "Keep the pack, palette, and season fixed if the face needs to stay the same. An automatic season changes the artwork as the calendar changes, and a cached page won't show it until the page regenerates. If someone picks a face, save its full ID, like blocks/bright-eyed.",
        ],
      },
      {
        title: "Render on the server. Load the CSS once.",
        paragraphs: [
          "Install " + packageName + " and import Avatar or AvatarGroup from " + packageName + "/server in a file without use client. Load the package CSS in your layout and set embedStyles={false} to skip inline style blocks. The SVG still has style attributes, and the stack uses them for spacing and rings. If your CSP blocks those too, test the result or use the image API with your own CSS and allow its origin in img-src.",
          "Zero client JS is for the avatar, not your whole Next.js page. SVG and CSS can still animate without hydration. Want eyes that follow your cursor or a click handler? Use one client pack import for that badge. The rest of the roster can stay on the server.",
          "Count HTML bytes too. Inline SVG is handy for a profile header or a small stack, but a few cached image requests may be cheaper than hundreds of SVGs. For a long list, try image URLs or pagination and measure both.",
        ],
      },
      {
        title: "Same face twice? Try avoidDuplicates",
        paragraphs: [
          "Use max to cap the stack. If two visible faces use the same character and color, avoidDuplicates tries another one. Pinned artwork and photos stay put. Once you run out of choices, repeats can still happen.",
          "Reordering the visible stack can change which faces get swapped. Need the same faces on every screen? Run assignAvatars on the server with stable account IDs, then save and render those assignments.",
        ],
      },
    ],
    codeExamples: [
      { title: "Install the package", language: "bash", code: "npm install " + packageName },
      {
        title: "One avatar and a stack in an App Router Server Component",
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
      { q: "Can I seed an SVG avatar with an email address?", a: ["Yes, but I'd use an opaque account ID. An email can change, and it can show up in a hosted URL or SVG title."] },
      { q: "Do I need unsafe-inline in my CSP?", a: ["Not for the server avatar's injected <style> block if you set embedStyles={false} and load the package CSS as an allowed stylesheet. The SVG still has inline style attributes, so a strict style-src or style-src-attr policy can still block those—test your production headers or use the image API. Your app and other dependencies may have separate CSP requirements."] },
      { q: "Does avoidDuplicates give every account a permanent avatar?", a: ["No. It just tries to avoid repeats in the visible group. Save explicit assignments if the faces need to stay the same across screens or sort orders."] },
    ],
    relatedSlugs: [api, selection, alternatives],
  },
  {
    slug: api,
    title: "Free Avatar URL API: Deterministic SVG & PNG Avatars for Emails, OG Images & Any Stack",
    description: "Get a seeded SVG or PNG from one URL. Use it in HTML, email, or Open Graph cards, or add interaction with a Web Component.",
    publishedAt: publishDate,
    updatedAt: publishDate,
    readingTime: "5 min read",
    keywords: ["free avatar URL API", "deterministic avatar API", "SVG avatar API", "PNG avatars for email", "Open Graph avatar"],
    intro: "Winkfold's free avatar API gives you an SVG from a URL. Add format=png for a PNG. No key, no SDK. Paste the URL into a Rails template, an email builder, or your social card renderer.",
    sections: [
      {
        title: "Build a deterministic URL",
        paragraphs: [
          "Start with " + apiUrl + ". Pass a public avatar key as name and a pack as variant, like blocks. Set shape and size to control the crop and dimensions. Size defaults to 64 px and clamps to the range from 16 to 512 px. Want a specific face? Use avatar=blocks/bright-eyed.",
          "Use URLSearchParams to build the query and HTML-escape the URL if you write it straight into a template. Don't put an email address, token, or private account ID in it. Image URLs get copied, forwarded, logged, and cached.",
          "Reuse the same URL so caches can do their job. The endpoint sends cache headers and an ETag. If the ETag still matches when a client revalidates, it can get a 304 instead of a new image body. Leave season unset or pin it if you want the art to stay put. With season=auto, it can change through the year.",
        ],
      },
      {
        title: "Use PNG for emails and social cards",
        paragraphs: [
          "Start with PNG for email and social crawlers. Use format=png and a full HTTPS URL. For a 48 px avatar in an email, request 96 px and set both display dimensions to 48. It'll look sharper on high-density screens. Add alt text when the image means something, and remember that some email clients block images.",
          "The API gives you a square avatar, not a wide Open Graph card. Place the PNG next to a readable title in your card renderer, then put the full URL to the finished image in og:image. Social sites can hang on to a cached copy after you change the avatar.",
        ],
      },
      {
        title: "Want the avatar to react? No React needed.",
        paragraphs: [
          "Use img if you just need a picture. For cursor tracking and click reactions in Vue, Svelte, Astro, or plain HTML, install the zero-dependency " + packageName + " package and import the Web Component registration in your browser bundle.",
          "Render winkfold-avatar with the same seed, variant, shape, and size. No bundler? Use an import map or a module URL the browser can load. A bare npm import won't work on its own. Stick with images for email and social cards, where you can't count on JavaScript.",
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
      { q: "Is the Winkfold avatar API free and does it need a key?", a: ["It's free, and you don't need a key. If you need control over how long the images stay available, render and host them yourself."] },
      { q: "What do I append to get a PNG avatar?", a: ["Add &format=png to a URL that already has query parameters (or ?format=png when it's the first parameter). PNG output is static."] },
      { q: "Can I use the avatar URL as my Open Graph image?", a: ["Yes, if a square preview is what you want. If you need a title, branding, or a wider layout, put the avatar into the card and link to the finished image."] },
    ],
    relatedSlugs: [server, selection, alternatives],
  },
];

export function findBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}
