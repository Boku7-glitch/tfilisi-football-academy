// The picture shown when the site is shared on Facebook, Messenger, WhatsApp, Viber etc.
// Generated once at build time (see Next.js docs: opengraph-image). Every page uses it unless a page
// adds its own opengraph-image file.
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const alt = 'ტფილისის საფეხბურთო აკადემია';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// The site's own Georgian font (the default font of the image generator has no Georgian letters).
const fontBold = await readFile(join(process.cwd(), 'public/fonts/bpg_nino_mtavruli_bold.ttf'));
const fontNormal = await readFile(join(process.cwd(), 'public/fonts/bpg_nino_mtavruli_normal.ttf'));
const crestSvg = await readFile(join(process.cwd(), 'public/logo/tfilisi-crest-white.svg'));
const crestSrc = `data:image/svg+xml;base64,${crestSvg.toString('base64')}`;

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          padding: '0 90px',
          gap: 70,
          background: 'linear-gradient(135deg, #061325 0%, #0b2a52 60%, #1d4ed8 100%)',
          color: 'white',
          fontFamily: 'BPG Nino Mtavruli',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- plain <img> is what ImageResponse renders */}
        <img src={crestSrc} width={238} height={454} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26, flex: 1 }}>
          <div style={{ fontSize: 30, color: '#7dd3fc', letterSpacing: 2 }}>TFILISI FOOTBALL ACADEMY</div>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.12 }}>ტფილისის საფეხბურთო აკადემია</div>
          <div style={{ fontSize: 32, color: '#cbd5e1', lineHeight: 1.35 }}>
            ფეხბურთი ბავშვებისთვის · ასაკობრივი ჯგუფები · თბილისი
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'BPG Nino Mtavruli', data: fontNormal, style: 'normal', weight: 400 },
        { name: 'BPG Nino Mtavruli', data: fontBold, style: 'normal', weight: 700 },
      ],
    }
  );
}
