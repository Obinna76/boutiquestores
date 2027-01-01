import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { CARD, fitName, fontFor, HEADLINE, HEADLINE_NAME, LINE_HEIGHT, NAME_PLACES, type NamePlace } from "@/lib/sellers/share-card";

const DARK_PURPLE = "#1E0A45";

/** The shop's name on one surface in the picture, such as the sign or the shopping bag. */
function PlacedName({ name, place }: { name: string; place: NamePlace }) {
  const { fontSize, lines } = fitName(name, place);
  return (
    <div
      style={{
        position: "absolute",
        left: place.x - place.width / 2,
        top: place.y - place.height / 2,
        width: place.width,
        height: place.height,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: place.align,
        transform: `rotate(${place.tilt}deg)`,
        color: place.color,
        fontFamily: `${fontFor(name, place.font)}, Inter`,
        fontSize,
        lineHeight: LINE_HEIGHT,
      }}
    >
      {lines.map((line, index) => (
        <div key={index} style={{ display: "flex", whiteSpace: "nowrap" }}>
          {line}
        </div>
      ))}
    </div>
  );
}

function Headline({ name }: { name: string }) {
  const { fontSize, lines } = fitName(name, HEADLINE_NAME);
  return (
    <div
      style={{
        position: "absolute",
        ...HEADLINE,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "Jakarta, Inter",
        lineHeight: LINE_HEIGHT,
      }}
    >
      <div style={{ display: "flex", fontSize: 38, color: DARK_PURPLE }}>Shop from</div>
      {lines.map((line, index) => (
        <div
          key={index}
          style={{
            display: "flex",
            whiteSpace: "nowrap",
            fontSize,
            // The colour only reaches as far as the box, so it is made taller to cover tails and dots below the line.
            paddingBottom: fontSize * 0.25,
            marginBottom: -fontSize * 0.25,
            color: "transparent",
            backgroundImage: "linear-gradient(90deg, #9A0B5E, #3C0A55)",
            backgroundClip: "text",
          }}
        >
          {line}
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "baseline", marginTop: 2 }}>
        <div style={{ display: "flex", fontSize: 28, color: DARK_PURPLE, marginRight: 9 }}>on</div>
        <div style={{ display: "flex", fontSize: 38, color: "#AD0B57" }}>BoutiqueStores.ng</div>
      </div>
    </div>
  );
}

const asset = (file: string) => readFile(path.join(process.cwd(), "assets", file));

/** Draws a shop's name onto the seller picture. Returns a JPG, because WhatsApp skips previews that are too heavy. */
export async function drawShopCard(name: string): Promise<Buffer> {
  const [picture, jakarta, playfair, inter] = await Promise.all([
    asset("share/seller-card.jpg"),
    asset("fonts/PlusJakartaSans-ExtraBold.ttf"),
    asset("fonts/PlayfairDisplay-BoldItalic.ttf"),
    // For letters the other fonts lack, such as the Hausa ƙ, ɗ and ɓ.
    asset("fonts/Inter-ExtraBold-latin-ext.ttf"),
  ]);
  const font = (fontName: string, data: Buffer) => ({ name: fontName, data: new Uint8Array(data).buffer, weight: 800 as const, style: "normal" as const });

  const names = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative" }}>
        <Headline name={name} />
        {Object.entries(NAME_PLACES).map(([key, place]) => (
          <PlacedName key={key} name={name} place={place} />
        ))}
      </div>
    ),
    { ...CARD, fonts: [font("Jakarta", jakarta), font("Playfair", playfair), font("Inter", inter)] },
  );

  return sharp(picture)
    .composite([{ input: Buffer.from(await names.arrayBuffer()) }])
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
}
