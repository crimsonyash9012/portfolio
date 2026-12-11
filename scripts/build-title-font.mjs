/**
 * Converts Satoshi Bold, the site's one type family (ITF Free Font License,
 * see src/app/fonts/README.md), into a small Three.js typeface JSON used for
 * the extruded 3D name in the world. Only the glyphs needed for titles are
 * kept (~15 KB).
 *
 * scripts/fonts/Satoshi-Bold.ttf is the wght=700 instance of
 * src/app/fonts/Satoshi-Variable.woff2, made with fontTools
 * (varLib.instancer, saved as plain TrueType).
 *
 *   node scripts/build-title-font.mjs
 *
 * Conversion logic follows three/examples/jsm/loaders/TTFLoader.js.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import opentype from "opentype.js";

const root = join(import.meta.dirname, "..");
const buffer = readFileSync(join(root, "scripts/fonts/Satoshi-Bold.ttf"));
const font = opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.'&-/ ";
const round = Math.round;
const scale = (100000 / ((font.unitsPerEm || 2048) * 72));
const glyphs = {};

for (const ch of chars) {
  const glyph = font.charToGlyph(ch);
  const token = { ha: round(glyph.advanceWidth * scale), x_min: round((glyph.xMin ?? 0) * scale), x_max: round((glyph.xMax ?? 0) * scale), o: "" };
  // TTF contours run clockwise; Three expects the opposite winding, so
  // each command list is reversed per contour (as TTFLoader does).
  const contours = [];
  let current = [];
  for (const cmd of glyph.path.commands) {
    if (cmd.type.toLowerCase() === "m") {
      current = [cmd];
      contours.push(current);
    } else if (cmd.type.toLowerCase() !== "z") {
      current.push(cmd);
    }
  }
  for (const contour of contours) {
    const reversed = [];
    for (let i = contour.length - 1; i >= 0; i--) {
      const cmd = contour[i];
      const prev = contour[i - 1];
      if (i === contour.length - 1) reversed.push({ type: "m", x: cmd.x, y: cmd.y });
      if (i === 0) break;
      if (cmd.type.toLowerCase() === "l") reversed.push({ type: "l", x: prev.x, y: prev.y });
      else if (cmd.type.toLowerCase() === "q") reversed.push({ type: "q", x: prev.x, y: prev.y, x1: cmd.x1, y1: cmd.y1 });
      else if (cmd.type.toLowerCase() === "c") reversed.push({ type: "b", x: prev.x, y: prev.y, x1: cmd.x2, y1: cmd.y2, x2: cmd.x1, y2: cmd.y1 });
    }
    for (const c of reversed) {
      const s = (v) => round(v * scale);
      if (c.type === "m" || c.type === "l") token.o += `${c.type} ${s(c.x)} ${s(c.y)} `;
      else if (c.type === "q") token.o += `q ${s(c.x)} ${s(c.y)} ${s(c.x1)} ${s(c.y1)} `;
      else token.o += `b ${s(c.x)} ${s(c.y)} ${s(c.x1)} ${s(c.y1)} ${s(c.x2)} ${s(c.y2)} `;
    }
  }
  glyphs[ch] = token;
}

const json = {
  glyphs,
  familyName: "Satoshi",
  ascender: round(font.ascender * scale),
  descender: round(font.descender * scale),
  underlinePosition: font.tables.post.underlinePosition,
  underlineThickness: font.tables.post.underlineThickness,
  boundingBox: { xMin: font.tables.head.xMin, xMax: font.tables.head.xMax, yMin: font.tables.head.yMin, yMax: font.tables.head.yMax },
  resolution: 1000,
  original_font_information: font.tables.name,
};
writeFileSync(join(root, "public/fonts/satoshi-title.json"), JSON.stringify(json));
console.log(`wrote public/fonts/satoshi-title.json (${Object.keys(glyphs).length} glyphs)`);
