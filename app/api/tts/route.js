export const runtime = 'nodejs';

const MAX_CHUNK = 180;
const VALID_LANGS = ['en', 'hi', 'bn', 'ta', 'ml', 'te'];

function splitTextIntoChunks(text, max = MAX_CHUNK) {
  text = String(text || '').trim();
  if (!text) return [];
  if (text.length <= max) return [text];

  const chunks = [];
  const parts = text.split(/(?<=[.!?।])\s+/);
  let buf = '';

  const flush = () => {
    if (buf) {
      chunks.push(buf);
      buf = '';
    }
  };

  for (const part of parts) {
    const candidate = buf ? `${buf} ${part}` : part;
    if (candidate.length <= max) {
      buf = candidate;
    } else {
      flush();
      if (part.length <= max) {
        buf = part;
      } else {
        const words = part.split(/\s+/);
        let wbuf = '';
        for (const w of words) {
          const cand = wbuf ? `${wbuf} ${w}` : w;
          if (cand.length <= max) {
            wbuf = cand;
          } else {
            if (wbuf) chunks.push(wbuf);
            wbuf = w.length <= max ? w : w.slice(0, max);
          }
        }
        buf = wbuf;
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks.filter(Boolean);
}

async function handleTts({ text, lang }) {
  const tl = VALID_LANGS.includes(String(lang || '').toLowerCase())
    ? String(lang).toLowerCase()
    : 'en';
  const chunks = splitTextIntoChunks(text, MAX_CHUNK);
  if (!chunks.length) {
    return new Response(null, {
      status: 204,
      headers: { 'Content-Type': 'audio/mpeg' },
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for (const chunk of chunks) {
          const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(chunk)}`;
          const res = await fetch(url, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
              Referer: 'https://translate.google.com/',
              Accept: 'audio/mpeg, audio/*, */*',
            },
          });
          if (!res.ok || !res.body) {
            throw new Error(`Google TTS failed: ${res.status}`);
          }
          const reader = res.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            controller.enqueue(value);
          }
        }
      } catch (err) {
        controller.error(err);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  return handleTts({
    text: searchParams.get('text') || '',
    lang: searchParams.get('lang') || 'en',
  });
}

export async function POST(req) {
  try {
    const body = await req.json();
    return handleTts({ text: body.text, lang: body.lang });
  } catch {
    return handleTts({ text: '', lang: 'en' });
  }
}
