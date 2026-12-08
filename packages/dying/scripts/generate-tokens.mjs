import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");
const tokensPath = path.join(pkgRoot, "src/tokens/tokens.json");
const themeCssPath = path.join(pkgRoot, "theme.css");

const tokens = JSON.parse(fs.readFileSync(tokensPath, "utf8"));
const c = tokens.primitive.color;
const m = tokens.primitive.motion;
const s = tokens.primitive.shadow;

function renderThemeBlock() {
  const graphiteVars = Object.entries(c)
    .filter(([k]) => k.startsWith("graphite-"))
    .map(([k, v]) => `  --color-${k}: ${v.$value};`)
    .join("\n");

  return `@import "./src/styles/elevation-and-states.css";
@import "./src/styles/utilities.css";
@source "./src";

/* AUTO-GENERATED FROM src/tokens/tokens.json — DO NOT EDIT MANUALLY.
 * Run \`pnpm --filter @mp/dying tokens:generate\` to regenerate.
 */

@theme {
  /* 10-Step Monochrome Graphite Scale */
${graphiteVars}

  /* Semantic Canvas & Surface Mappings */
  --color-canvas: var(--canvas, ${c["graphite-900"].$value});
  --color-sidebar: var(--sidebar, ${c["graphite-950"].$value});
  --color-surface: var(--surface, ${c["graphite-800"].$value});
  --color-surface-0: var(--surface-0, ${c["graphite-900"].$value});
  --color-surface-1: var(--surface-1, #1a1a1e);
  --color-surface-2: var(--surface-2, ${c["graphite-800"].$value});
  --color-surface-3: var(--surface-3, #252529);
  --color-surface-4: var(--surface-4, ${c["graphite-700"].$value});
  --color-surface-tint: var(--surface-tint, rgba(255, 106, 77, 0.08));
  --color-surface-hover: var(--surface-hover, #28282c);
  --color-surface-active: var(--surface-active, ${c["graphite-700"].$value});
  --color-border-subtle: var(--border-subtle, ${c["white-a8"].$value});
  --color-border-muted: var(--border-muted, ${c["white-a12"].$value});
  --color-border-focus: var(--border-focus, ${c["white-a40"].$value});

  /* Typography Colors */
  --color-text-primary: var(--text-primary, ${c.white.$value});
  --color-text-secondary: var(--text-secondary, #98989d);
  --color-text-tertiary: var(--text-tertiary, ${c["graphite-400"].$value});
  --color-text-kicker: var(--text-kicker, ${c["graphite-400"].$value});
  --color-text-inverse: var(--text-inverse, ${c.black.$value});

  /* Glass & Acrylic */
  --color-glass-frosted: var(--glass-frosted, ${c["glass-frosted"].$value});
  --color-glass-elevated: var(--glass-elevated, ${c["glass-elevated"].$value});

  /* Status Colors */
  --color-status-success: ${c.success.$value};
  --color-status-warning: ${c.warning.$value};
  --color-status-error: ${c.error.$value};
  --color-status-info: ${c.info.$value};

  /* Brand Colors (GaneGan Identity) */
  --color-brand-primary: var(--brand-primary, ${c["brand-coral"].$value});
  --color-brand-on-primary: var(--brand-on-primary, ${c.white.$value});
  --color-brand-hover: var(--brand-hover, #ff856c);
  --color-brand-subtle: var(--brand-subtle, rgba(255, 106, 77, 0.15));
  --color-brand-glow: var(--brand-glow, rgba(255, 106, 77, 0.25));

  /* Backward-compatibility aliases */
  --color-oled-black: ${c["graphite-900"].$value};
  --color-oled-surface: ${c["graphite-800"].$value};
  --color-oled-surface-elevated: #28282c;
  --color-oled-card: ${c["graphite-800"].$value};
  --color-oled-muted: #28282c;

  --color-acrylic-base: ${c["glass-frosted"].$value};
  --color-acrylic-hover: #28282c;
  --color-acrylic-active: ${c["graphite-700"].$value};
  --color-acrylic-border: ${c["white-a8"].$value};
  --color-acrylic-specular: rgba(255, 255, 255, 0.15);

  /* Spring Physics Curves */
  --ease-spring-snappy: ${m.spring.snappy.$value};
  --ease-spring-smooth: ${m.spring.smooth.$value};
  --ease-spring-tactile: ${m.spring.tactile.$value};
  --ease-spring-bouncy: ${m.spring.bouncy.$value};

  /* Elevation & Shadows */
  --shadow-specular-inset: ${s["specular-inset"].$value};
  --shadow-specular-glow: ${s["specular-glow"].$value};
  --shadow-pill-dock: ${s["pill-dock"].$value};
}

:root,
[data-theme="dark"] {
  --canvas: ${c["graphite-900"].$value};
  --sidebar: ${c["graphite-950"].$value};
  --surface: ${c["graphite-800"].$value};
  --surface-hover: #28282c;
  --surface-active: ${c["graphite-700"].$value};
  --border-subtle: ${c["white-a8"].$value};
  --border-muted: ${c["white-a12"].$value};
  --border-focus: ${c["white-a40"].$value};

  --text-primary: ${c.white.$value};
  --text-secondary: #98989d;
  --text-tertiary: ${c["graphite-400"].$value};
  --text-kicker: ${c["graphite-400"].$value};
  --text-inverse: ${c.black.$value};

  --glass-frosted: ${c["glass-frosted"].$value};
  --glass-elevated: ${c["glass-elevated"].$value};

  --brand-primary: ${c["brand-coral"].$value};
  --brand-hover: #ff856c;
  --brand-subtle: rgba(255, 106, 77, 0.15);
  --brand-glow: rgba(255, 106, 77, 0.25);

  --acrylic-ultra-thin: rgba(255, 255, 255, 0.03);
  --acrylic-thin: rgba(255, 255, 255, 0.06);
  --acrylic-regular: ${c["glass-frosted"].$value};
  --acrylic-thick: rgba(30, 30, 34, 0.95);

  --specular-border: ${c["white-a8"].$value};
  --specular-highlight: ${c["white-a16"].$value};
  --specular-shadow: inset 0 1px 0 0 var(--specular-highlight), inset 0 0 0 1px var(--specular-border);

  --spring-snappy: ${m.spring.snappy.$value};
  --spring-smooth: ${m.spring.smooth.$value};
  --spring-tactile: ${m.spring.tactile.$value};
  --spring-bouncy: ${m.spring.bouncy.$value};
}

[data-theme="oled"] {
  --canvas: #000000;
  --sidebar: #000000;
  --surface: #101012;
  --surface-hover: #1c1c1f;
  --surface-active: #242428;
  --border-subtle: rgba(255, 255, 255, 0.12);
  --border-muted: rgba(255, 255, 255, 0.18);
  --border-focus: rgba(255, 255, 255, 0.50);

  --text-primary: #ffffff;
  --text-secondary: #a1a1a6;
  --text-tertiary: #8e8e93;
  --text-kicker: #8e8e93;
  --text-inverse: #000000;

  --glass-frosted: rgba(16, 16, 18, 0.90);
  --glass-elevated: rgba(16, 16, 18, 0.96);

  --brand-primary: ${c["brand-coral"].$value};
  --brand-hover: #ff856c;
  --brand-subtle: rgba(255, 106, 77, 0.20);
  --brand-glow: rgba(255, 106, 77, 0.30);

  --specular-border: rgba(255, 255, 255, 0.12);
  --specular-highlight: rgba(255, 255, 255, 0.18);
  --specular-shadow: inset 0 1px 0 0 var(--specular-highlight), inset 0 0 0 1px var(--specular-border);
}

[data-theme="light"] {
  --canvas: ${c["graphite-50"].$value};
  --sidebar: #f0f0f2;
  --surface: #ffffff;
  --surface-hover: ${c["graphite-100"].$value};
  --surface-active: ${c["graphite-200"].$value};
  --border-subtle: rgba(0, 0, 0, 0.08);
  --border-muted: rgba(0, 0, 0, 0.14);
  --border-focus: rgba(0, 0, 0, 0.40);

  --text-primary: ${c["graphite-950"].$value};
  --text-secondary: ${c["graphite-500"].$value};
  --text-tertiary: #8e8e93;
  --text-kicker: ${c["graphite-500"].$value};
  --text-inverse: #ffffff;

  --glass-frosted: rgba(255, 255, 255, 0.85);
  --glass-elevated: rgba(255, 255, 255, 0.95);

  --brand-primary: ${c["brand-vermillion"].$value};
  --brand-hover: #b83820;
  --brand-subtle: rgba(214, 69, 43, 0.12);
  --brand-glow: rgba(214, 69, 43, 0.18);

  --specular-border: rgba(0, 0, 0, 0.08);
  --specular-highlight: rgba(255, 255, 255, 0.75);
  --specular-shadow: inset 0 1px 0 0 var(--specular-highlight), inset 0 0 0 1px var(--specular-border);
}
`;
}

const output = renderThemeBlock();
const isCheck = process.argv.includes("--check");

if (isCheck) {
  const existing = fs.existsSync(themeCssPath)
    ? fs.readFileSync(themeCssPath, "utf8")
    : "";
  if (existing !== output) {
    console.error("theme.css is out of sync with src/tokens/tokens.json. Run `pnpm --filter @mp/dying tokens:generate`.");
    process.exit(1);
  }
  console.log("theme.css is in sync with src/tokens/tokens.json.");
} else {
  fs.writeFileSync(themeCssPath, output, "utf8");
  console.log("Generated theme.css from src/tokens/tokens.json.");
}
