import type { Signal } from './types';

// 显式普通话无声调音节表；不以声母、韵母笛卡尔积生成候选。
const syllables = new Set(`
a ai an ang ao
ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
ca cai can cang cao ce cen ceng
cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo
ci cong cou cu cuan cui cun cuo
da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo
e ei en eng er
fa fan fang fei fen feng fo fou fu
ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo
ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo
la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve
ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nv nve
o ou
pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu
qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
ran rang rao re ren reng ri rong rou ru ruan rui run ruo
sa sai san sang sao se sen seng
sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo
si song sou su suan sui sun suo
ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo
wa wai wan wang wei wen weng wo wu
xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun
ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun
za zai zan zang zao ze zei zen zeng
zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo
zi zong zou zu zuan zui zun zuo
`.trim().split(/\s+/));

const prefixes = new Set<string>();
let maxSyllableLength = 0;
for (const syllable of syllables) {
  maxSyllableLength = Math.max(maxSyllableLength, syllable.length);
  for (let length = 1; length < syllable.length; length += 1) {
    prefixes.add(syllable.slice(0, length));
  }
}

export interface PinyinAnalysis {
  valid: boolean;
  syllables: string[];
  prefix: boolean;
  signal: Signal;
}

interface SegmentResult {
  parts: string[] | null;
  prefix: boolean;
}

function segment(text: string): SegmentResult {
  const count = Array<number>(text.length + 1).fill(Infinity);
  const previous = Array<number>(text.length + 1).fill(-1);
  count[0] = 0;
  for (let start = 0; start < text.length; start += 1) {
    if (!Number.isFinite(count[start])) continue;
    for (let length = Math.min(maxSyllableLength, text.length - start); length > 0; length -= 1) {
      const end = start + length;
      if (syllables.has(text.slice(start, end)) && count[start] + 1 < count[end]) {
        count[end] = count[start] + 1;
        previous[end] = start;
      }
    }
  }
  if (Number.isFinite(count[text.length])) {
    const parts: string[] = [];
    for (let end = text.length; end > 0;) {
      const start = previous[end];
      parts.push(text.slice(start, end));
      end = start;
    }
    return { parts: parts.reverse(), prefix: false };
  }
  for (let start = Math.max(0, text.length - maxSyllableLength); start < text.length; start += 1) {
    if (Number.isFinite(count[start]) && prefixes.has(text.slice(start))) {
      return { parts: null, prefix: true };
    }
  }
  return { parts: null, prefix: false };
}

export function analyzePinyin(input: string): PinyinAnalysis {
  const missed = (detail: string, prefix = false, skipped = false): PinyinAnalysis => ({
    valid: false, syllables: [], prefix,
    signal: { name: 'pinyin', hit: false, status: prefix || skipped ? 'uncertain' : 'miss', detail },
  });
  if (input.length > 128) return missed('超过 128 字符，已跳过拼音切分。', false, true);
  const text = input.toLowerCase().replace(/ü/g, 'v');
  if (!/^[a-z]+(?:'[a-z]+)*$/.test(text)) {
    return missed('不符合无声调拼音格式；仅接受字母、ü/v 与音节间英文撇号。');
  }
  const groups = text.split("'");
  const parts: string[] = [];
  for (let index = 0; index < groups.length; index += 1) {
    const result = segment(groups[index]);
    if (!result.parts) {
      const prefix = result.prefix && index === groups.length - 1;
      return missed(prefix
        ? '未能完整切分；末尾可能只是未完成的音节前缀，不能据此认定为拼音。'
        : '无法按合法音节表完整切分，不构成合法拼音。', prefix);
    }
    parts.push(...result.parts);
  }
  return {
    valid: true, syllables: parts, prefix: false,
    signal: {
      name: 'pinyin', hit: true, status: 'hit',
      detail: parts.length === 1
        ? `合法单音节：${parts[0]}；单音节不独立触发纠正。`
        : `合法多音节切分：${parts.join('-')}；仅表示拼写可切分，不推断具体汉字。`,
    },
  };
}
