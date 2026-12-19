// Draw past the viewport so the same artwork can move inside any of the three crops.
// Only compiled SVG goes into each pack. The native drawing supplies the eyes and motion.
const part = (name, art) => `<g data-part="${name}">${art}</g>`;

// On these four portraits the eyes extend beyond the moving cut. Anchor both
// layers at the resting pivot so a blink or pointer tilt can't move just one.
const framePivots = {
  "bauhaus/pip": ["berries", 52.5, 13.25],
  "bauhaus/chime": ["bell", 71.67, 78.42],
  "bauhaus/torch": ["bud", 43, 16.75],
  "bauhaus/notch": ["mood", 45.54, 51],
};

export function silhouetteFrameRules(id) {
  const pivot = framePivots[id];
  if (!pivot) return undefined;
  const [name, x, y] = pivot;
  return `{R}:not([data-wf-shape="auto"]) [data-part="${name}"]{transform-box:view-box;transform-origin:${x}px ${y}px}`;
}

export function drawSilhouetteFrame(id, eyes) {
  function drawing(rim) {
    // Both layers run the same motion. Reference only the static paths so the
    // animation selectors reach their groups without crossing a <use> boundary.
    let index = 0;
    const cut = art => {
      const ref = `__ART_ID__-cut-${++index}`;
      return rim ? `<use href="#${ref}"/>` : `<g id="${ref}">${art}</g>`;
    };
    const path = d => cut(`<path d="${d}"/>`);
    const radial = (count, d, start = 0) => cut(Array.from({ length: count }, (_, i) =>
      `<path transform="rotate(${start + i * 360 / count} 50 50)" d="${d}"/>`
    ).join(""));

    const face = (x, y, scale, cx, cy) => rim ? "" : part("face",
      `<g transform="translate(${x} ${y}) scale(${scale}) translate(${-cx} ${-cy})">${eyes}</g>`
    );

    switch (id) {
      case "bauhaus/dizzy":
        return part("whirl", radial(8, "M20 -33Q42 -12 47 22Q49 38 53 22Q60 -8 81 -33Z", 9))
          + face(49, 49, 1.54, 49, 48);
      case "bauhaus/clover":
        return part("fold", radial(4, "M8 -47C22 3 42 3 47 24Q51 37 54 24C64 0 87 -5 97 -36Z", 39))
          + face(51, 50, 1.43, 52, 49);
      case "bauhaus/cuppa":
        return part("cup", path("M-30 -39C15 -21 22 19 31 41Q34 3 62 -42ZM42 -42Q68 -7 68 35Q78 2 117 -26Z"))
          + face(48, 60, 1.15, 49, 61);
      case "bauhaus/fizz":
        return part("rays", radial(16, "M40 -36L48 19L52 19L60 -36Z", 6))
          + face(51, 48, 1.67, 53, 46);
      case "bauhaus/frill":
        return part("ruffle", radial(9, "M19 -39Q33 11 50 20Q68 11 81 -39Z", 13))
          + face(42, 43, 1.84, 35, 38);

      case "bauhaus/pip":
        return part("leaves", path("M-26 2C-8 46 15 58 46 51L46 74Q28 46 -26 50ZM126 0C111 42 86 58 54 51L54 74Q72 46 126 50ZM-26 59Q17 59 46 86Q19 72 -26 76ZM126 57Q85 60 54 86Q85 70 126 77Z"))
          + part("berries", path("M3 -23Q20 -6 27 16Q34 -4 47 -23Z M57 -21Q72 -2 73 15Q83 -3 102 -21Z")
            + face(50, 34, 1.41, 50, 30));
      case "bauhaus/chime":
        return path("M-12 4Q10 22 15 52Q17 7 57 -18H-12ZM-10 44Q22 56 21 111H-10Z")
          + part("bell", path("M11 122C7 95 23 78 15 55Q31 76 47 60Q64 80 80 59Q103 78 133 49V124Z")
            + face(58, 44, 1.86, 72, 44));
      case "bauhaus/fiddle":
        return part("curl", path("M26 127C44 83 -12 69 6 22C25 -28 111 -11 106 40C101 98 18 85 27 40C32 15 69 10 82 32C69 22 42 24 42 45C42 70 90 68 90 39C90 1 28 1 22 33C16 66 61 82 39 130Z")
            + face(61, 44, 1.38, 61, 44))
          + part("leaf", path("M43 118Q43 74 104 76Q71 102 43 118Z"));
      case "bauhaus/quill":
        return part("fan", path("M-25 1Q36 12 39 61Q57 9 125 9L125 28Q58 33 41 71Q40 74 38 77Q25 32 -25 32ZM-25 45Q26 57 32 92Q53 49 125 46L125 65Q49 71 30 115L21 116Q17 74 -25 74Z")
          + face(53, 34, 1.64, 59, 30));
      case "bauhaus/torch":
        return part("blade", path("M55 120Q56 53 126 23L126 120ZM-19 47Q40 63 52 118H-19Z"))
          + part("bud", path("M-16 -29Q11 0 21 22Q26 -6 45 -29ZM42 -29Q65 4 61 27L102 -29Z")
            + face(41, 42, 2.05, 34, 39));

      case "bauhaus/skip":
        return part("mood", path("M-34 42L27 34L-34 84ZM132 12L44 67L132 55ZM-34 72L42 66L-34 132ZM134 39L58 124H134Z")
          + face(51, 36, 1.34, 69, 22));
      case "bauhaus/crimp":
        return part("mood", part("fold", path("M-30 -23L49 54L-30 129Z"))
          + part("foot", path("M133 -34L49 54L133 121Z"))
          + face(47, 34, 1.08, 45, 35));
      case "bauhaus/flint":
        return part("mood", part("wing", path("M-40 -45L38 36L-43 22ZM-33 32L24 50L-35 82ZM130 0L79 -24L111 52Z"))
          + part("fin", path("M-31 77L41 65L-35 141ZM125 23L34 119L128 130Z"))
          + face(54, 46, 1.94, 52, 44));
      case "bauhaus/notch":
        return part("mood", path("M17 -30H33V34H17ZM60 -30H79V34H60ZM33 72H65V132H33Z")
          + face(45, 52, 1.07, 45, 56));
      case "bauhaus/prong":
        return part("mood", path("M-25 -38L25 43L13 -38ZM14 -38L44 32L49 -38ZM51 -38L64 40L97 -38ZM112 -38L80 52L138 15ZM-29 115L29 76L12 131ZM127 113L76 77L90 131Z")
          + face(54, 58, 2.07, 55, 61));

      case "bauhaus/slink":
        return part("mood", path("M129 9C103 59 65 37 43 47C28 54 32 62 49 56C89 42 106 54 129 85ZM-35 30C-5 86 17 78 39 71C56 66 63 71 48 78C25 89 18 99 -35 100Z")
          + face(52, 32, 1.51, 61, 22));
      case "bauhaus/curl":
        return part("mood", path("M-31 -25H61C26 5 66 63 44 46C15 24 -2 81 -31 63ZM10 115C107 100 70 15 99 -28L128 126Z")
          + face(42, 65, 1.31, 39, 74));
      case "bauhaus/drift":
        return part("mood", path("M-34 42C6 61 27 4 6 -29L-35 -35ZM25 -36C72 10 23 41 46 33C74 23 74 -10 115 -22L115 -35ZM-14 130C-7 86 21 71 38 65C57 59 30 96 35 130ZM69 138C44 89 66 87 92 54C121 17 126 34 133 32V144Z")
          + face(42, 49, 1.18, 36, 47));
      case "bauhaus/plop":
        return part("mood", path("M-28 64Q1 27 40 -28H-28ZM20 -30C48 -6 56 -5 65 17C72 35 89 3 132 61L136 -30ZM-30 13C-6 57 41 101 77 79C115 55 111 52 131 53L134 146H-32Z")
          + face(50, 46, 1.15, 51, 38));
      case "bauhaus/vault":
        return part("mood", path("M20 139C20 91 24 49 47 49C74 49 78 93 81 139Z"))
          + face(57, 32, 1.74, 63, 29);

      case "bauhaus/flare":
        return part("wheel", radial(8, "M15 -38Q47 -1 33 31Q59 14 55 -41Z", -12))
          + face(50, 49, 1.5, 50, 48);
      case "bauhaus/dawn":
        return part("actor", path("M-30 46L15 54L-30 28ZM-33 1L25 42L-8 -31ZM0 -29L39 34L31 -35ZM41 -31L54 32L70 -31ZM81 -27L68 37L125 -24ZM132 -12L77 47L132 24ZM130 43L81 58H131ZM-18 85H120V135H-18Z")
          + face(43, 62, 1.88, 36, 65));
      case "bauhaus/glint":
        return part("actor", path("M-24 44Q41 44 43 -28H-24ZM44 -28Q45 41 126 45V-28ZM-24 46Q38 51 42 124H-24ZM43 125Q46 51 126 46V126Z")
          + (rim ? "" : part("spark", '<path fill="__BG__" d="M75 10Q76 22 88 23Q76 25 75 36Q73 24 62 23Q74 21 75 10Z"/>'))
          + face(44, 48, 1.56, 46, 50));
      case "bauhaus/nova":
        return part("actor", path("M-22 -18L34 29L18 -22ZM38 -21L51 37L72 -21ZM98 -29L65 31L126 3ZM128 15L82 38L128 46ZM135 58L71 59L132 91ZM102 124L58 63L58 131ZM36 126L42 62L-5 124ZM-27 106L25 63L-27 68ZM-32 53L20 38L-32 17Z")
          + face(50, 49, 1.45, 51, 48));
      case "bauhaus/streak":
        return part("actor", path("M-28 -39L48 33L19 -37ZM-36 -22L30 47L-36 30ZM-30 42L25 65L-30 86ZM-33 73Q43 107 119 60V139H-33ZM36 -39Q72 12 70 30L134 69V-35Z")
          + face(62, 58, 1.39, 71, 62));
      default:
        throw new Error(`Missing framed drawing for ${id}`);
    }
  }

  return '<defs><clipPath id="__ART_ID__-surface">__CLIP_SHAPE__</clipPath></defs>'
    + `<rect width="100" height="100" fill="__INK__"/><g __RIM__>${drawing(true)}</g>`
    + '<g clip-path="url(#__ART_ID__-surface)">'
    + `<rect width="100" height="100" fill="__BG__"/><g fill="__INK__">${drawing(false)}</g></g>`;
}
