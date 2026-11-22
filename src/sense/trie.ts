import { CONSERVATIVE_WORDS, HIGH_FREQUENCY_WORDS, TECHNICAL_WORDS } from './dictionary';
import type { Signal } from './types';

export type FrequencyBand = 'high' | 'medium';

export interface DictionaryEntry {
  word: string;
  frequency: FrequencyBand;
  technical: boolean;
}

export interface DictionaryStats {
  total: number;
  high: number;
  medium: number;
  technical: number;
}

interface TrieNode {
  children: Map<string, TrieNode>;
  entry?: DictionaryEntry;
}

const createNode = (): TrieNode => ({ children: new Map() });

export class WordTrie {
  private readonly root = createNode();
  private count = 0;

  get size(): number {
    return this.count;
  }

  insert(input: string, frequency: FrequencyBand, technical = false): void {
    if (input.length > 128) return;
    const word = input.trim().toLowerCase();
    if (!/^[a-z]+$/.test(word)) return;
    let node = this.root;
    for (const character of word) {
      let child = node.children.get(character);
      if (!child) {
        child = createNode();
        node.children.set(character, child);
      }
      node = child;
    }
    if (!node.entry) this.count += 1;
    node.entry = {
      word,
      frequency: node.entry?.frequency === 'high' ? 'high' : frequency,
      technical: technical || (node.entry?.technical ?? false),
    };
  }

  private findNode(input: string): TrieNode | undefined {
    if (input.length > 128) return undefined;
    const word = input.trim().toLowerCase();
    if (!/^[a-z]+$/.test(word)) return undefined;
    let node = this.root;
    for (const character of word) {
      const child = node.children.get(character);
      if (!child) return undefined;
      node = child;
    }
    return node;
  }

  lookup(word: string): DictionaryEntry | undefined {
    const entry = this.findNode(word)?.entry;
    return entry ? { ...entry } : undefined;
  }

  hasPrefix(prefix: string): boolean {
    return this.findNode(prefix) !== undefined;
  }

  get stats(): DictionaryStats {
    const result: DictionaryStats = { total: 0, high: 0, medium: 0, technical: 0 };
    const pending = [this.root];
    while (pending.length > 0) {
      const node = pending.pop()!;
      if (node.entry) {
        result.total += 1;
        result[node.entry.frequency] += 1;
        if (node.entry.technical) result.technical += 1;
      }
      pending.push(...node.children.values());
    }
    return result;
  }
}

const dictionary = new WordTrie();
for (const word of HIGH_FREQUENCY_WORDS) dictionary.insert(word, 'high');
for (const word of CONSERVATIVE_WORDS) dictionary.insert(word, 'high');
for (const word of TECHNICAL_WORDS) dictionary.insert(word, 'medium', true);

export const dictionarySize: number = dictionary.size;
export const dictionaryStats: Readonly<DictionaryStats> = Object.freeze(dictionary.stats);

export interface DictionaryAnalysis {
  found: boolean;
  frequency: FrequencyBand | null;
  technical: boolean;
  signal: Signal;
}

export function lookupDictionary(input: string): DictionaryAnalysis {
  if (input.length > 128) {
    return {
      found: false, frequency: null, technical: false,
      signal: { name: 'dict', hit: false, status: 'uncertain', detail: '超过 128 字符，已跳过词典查询。' },
    };
  }
  const words = input.trim().toLowerCase().split(/ +/);
  const entries = words.map((word) => dictionary.lookup(word));
  const matches = entries.filter((entry): entry is DictionaryEntry => entry !== undefined);
  const found = matches.length > 0 && matches.length === words.length;
  const frequency = found ? (matches.every((entry) => entry.frequency === 'high') ? 'high' : 'medium') : null;
  const technical = found && matches.some((entry) => entry.technical);
  let detail = '静态词典未收录完整输入；未命中不代表输入错误。';
  if (found) {
    const tier = frequency === 'high' ? '高频' : '中频';
    detail = words.length === 1
      ? `精确命中${tier}${technical ? '技术' : '常用'}词。`
      : `全部 ${words.length} 个词精确命中，最低为${tier}档${technical ? '，包含技术词' : ''}。`;
  } else if (matches.length > 0) {
    detail = `仅 ${matches.length}/${words.length} 个词命中，不能确认整段为英文词典短语。`;
  }
  return {
    found, frequency, technical,
    signal: { name: 'dict', hit: found, status: found ? 'hit' : matches.length > 0 ? 'uncertain' : 'miss', detail },
  };
}
