import { practiceBank, PracticeCard, shuffle } from '../data/practiceBank';
import { generateAiResponse, getAiStatus } from './aiProviderService';

const normalize = (s: string) => s.normalize('NFKC').toLowerCase().trim()
  .replace(/\s+/g, ' ').replace(/[?.!]+$/, '');
const valid = (s: unknown, max: number): s is string =>
  typeof s === 'string' && s.trim().length > 0 && s.length <= max;

export function parseCards(text: string): PracticeCard[] {
  try {
    const rows: unknown = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1));
    if (!Array.isArray(rows)) return [];
    const cards = new Map<string, PracticeCard>();
    for (const row of rows.slice(0, 10)) {
      if (!row || !valid(row.prompt, 320) || !valid(row.explanation, 450) ||
          !valid(row.answer, 120) || !Array.isArray(row.options) || row.options.length !== 4 ||
          !row.options.every((v: unknown) => valid(v, 120))) continue;
      const options: string[] = row.options.map((v: string) => v.trim());
      const answer: string = row.answer.trim();
      if (new Set(options.map(normalize)).size !== 4 || !options.includes(answer)) continue;
      const key = normalize(row.prompt);
      if (key.length < 8) continue;
      cards.set(key, {prompt: row.prompt.trim(), options, answer,
        explanation: row.explanation.trim(), generated: true});
    }
    return [...cards.values()];
  } catch { return []; }
}

// Refill in the background. Only catalog topics and local examples go to Gemini.
const buffers = new Map<string, {cards: PracticeCard[]; next: number; busy: boolean}>();
let pending = 0;
function refill(id: string, topic: string, examples: PracticeCard[]) {
  const buf = buffers.get(id) ?? {cards: [] as PracticeCard[], next: 0, busy: false};
  buffers.set(id, buf);
  const ai = getAiStatus();
  if (ai.configured && ai.provider === 'gemini' && !buf.busy && pending < 2 &&
      Date.now() >= buf.next && buf.cards.length < 12 && process.env.NODE_ENV !== 'test' && !process.env.NODE_TEST_CONTEXT) {
    buf.busy = true;
    pending++;
    buf.next = Date.now() + 120000;
    void generateAiResponse({
      subject: topic, language: 'English', mode: 'simple',
      message: [
        'Return only a JSON array of 6 new school-level multiple choice problems about ' + topic,
        'Use varied scenarios and one unambiguous correct option. Check each result.',
        'Do not repeat these examples: ' + JSON.stringify(shuffle(examples).slice(0,4).map(q=>q.prompt)),
        'Schema: [{"prompt":"...","options":["...","...","...","..."],"answer":"exact option text","explanation":"brief reasoning"}]',
      ].join('\n'),
    }).then(text => {
      const used = new Set([...examples, ...buf.cards].map(q => normalize(q.prompt)));
      buf.cards.push(...parseCards(text).filter(q => !used.has(normalize(q.prompt))));
    }).catch(() => { /* Local cards remain available. */ })
      .finally(() => { pending--; buf.busy = false; });
  }
  return buf;
}

// Per-student LRU, bounded independently of the number of requests.
const recent = new Map<string, string[]>();
export function drawPractice(owner: string, id: string, topic: string, count: number): PracticeCard[] {
  const local = practiceBank(id);
  if (!local.length) throw new Error('Unknown practice topic');
  const key = JSON.stringify([owner,id]);
  const history = recent.get(key) ?? [];
  const buf = refill(id, topic, local);
  const extras = buf.cards.filter(q => !history.includes(normalize(q.prompt))).slice(0, Math.ceil(count/4));
  buf.cards = buf.cards.filter(q => !extras.includes(q));
  // Prefer least recently used cards. Separate reverse-direction clues.
  const ordered = shuffle(local).sort((a,b) =>
    history.indexOf(normalize(a.prompt)) - history.indexOf(normalize(b.prompt)));
  const chosen = [...extras];
  const overflow: PracticeCard[] = [];
  for (const q of ordered) {
    if (chosen.length >= count) break;
    if (!history.includes(normalize(q.prompt)) && chosen.some(x => x.explanation === q.explanation) && q.prompt.includes(' — ')) overflow.push(q);
    else if (history.includes(normalize(q.prompt)) && overflow.length) {
      chosen.push(...overflow.splice(0, count - chosen.length));
      if (chosen.length < count) chosen.push(q);
    }
    else chosen.push(q);
  }
  chosen.push(...overflow.slice(0, count - chosen.length));
  const round = shuffle(chosen);
  const keys = round.map(q => normalize(q.prompt));
  recent.delete(key);
  recent.set(key, [...history.filter(k => !keys.includes(k)), ...keys].slice(-120));
  if (recent.size > 5000) recent.delete(recent.keys().next().value!);
  return round.map(q => ({...q, options: shuffle(q.options)}));
}
