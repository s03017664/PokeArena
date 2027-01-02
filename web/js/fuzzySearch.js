/**
 * PokeArena v5.5 — Ultra-Forgiving Cantonese/Mandarin Phonetic + Fuzzy + 120+ HK Legacy Aliases Search Engine
 * Supports:
 * - 120+ Hong Kong classic Cantonese translations & nicknames
 * - Simplified <-> Traditional Chinese normalization
 * - Cantonese & Mandarin homophone / near-homophone phonetic grouping (e.g. 廟蛙花→妙蛙花, 若丁魚→弱丁魚, 夾河忍蛙→甲賀忍蛙, 赤焰跑哮虎→熾焰咆哮虎)
 * - Levenshtein edit distance & subsequence fuzzy ranking
 */

export const HK_POKEMON_ALIASES_V55 = {
  // Gen 1 Classics (HK Legacy Cantonese + Nicknames)
  '奇異種子': '妙蛙種子', '奇異草': '妙蛙草', '奇異花': '妙蛙花', '妙娃花': '妙蛙花', '妙娃種子': '妙蛙種子',
  '小火龍': '小火龍', '火恐龍': '火恐龍', '火龍': '噴火龍', '噴火': '噴火龍', '老噴': '噴火龍', 'charizard': '噴火龍',
  '車厘龜': '傑尼龜', '車里龜': '傑尼龜', '卡美龜': '卡咪龜', '水箭龜': '水箭龜', '水箭': '水箭龜',
  '綠毛蟲': '綠毛蟲', '巴他蝶': '巴大蝶', '大針蜂': '大針蜂', '比比鳥': '比雕', '波波': '波波',
  '比卡超': '皮卡丘', '皮卡超': '皮卡丘', '比加超': '皮卡丘', '俾卡超': '皮卡丘', '彼卡超': '皮卡丘', 'pikachu': '皮卡丘',
  '雷超': '雷丘', '皮丘': '皮丘', '比超': '皮丘',
  '穿山鼠': '穿山鼠', '尼多王': '尼多王', '尼多后': '尼多后', '皮皮': '皮皮',
  '六尾': '六尾', '九尾': '九尾', '波波球': '胖丁', '肥波球': '胖丁', '胖丁': '胖丁',
  '超音蝠': '超音蝠', '行路草': '走路草', '霸王花': '霸王花', '喵喵怪': '喵喵', '喵喵': '喵喵',
  '傻鴨': '可達鴨', '可達鴨': '可達鴨', '哥達鴨': '哥達鴨', '火爆猴': '火爆猴',
  '護主犬': '卡蒂狗', '奉神犬': '風速狗', '風速狗': '風速狗', '蚊香蝌蚪': '蚊香蝌蚪', '蚊香泳士': '蚊香泳士',
  '凱西': '凱西', '勇吉拉': '勇吉拉', '胡地': '胡地', '腕力': '腕力', '豪力': '豪力', '怪力': '怪力',
  '大食花': '大食花', '毒刺水母': '毒刺水母', '小拳石': '小拳石', '隆隆岩': '隆隆岩',
  '小火馬': '小火馬', '烈焰馬': '烈焰馬', '呆呆獸': '呆呆獸', '呆殼獸': '呆殼獸', '小磁怪': '小磁怪',
  '大蔥鴨': '大蔥鴨', '嘟嘟利': '嘟嘟利', '臭臭泥': '臭臭泥', '刺甲貝': '刺甲貝',
  '鬼斯': '鬼斯', '鬼斯通': '鬼斯通', '耿鬼': '耿鬼', '大岩蛇': '大岩蛇',
  '頑皮蛋': '霹靂電球', '頑皮雷彈': '頑皮雷彈', '椰蛋樹': '椰蛋樹', '卡拉卡拉': '卡拉卡拉', '嘎啦嘎啦': '嘎啦嘎啦',
  '沙古拉': '飛腿郎', '比華拉': '快拳郎', '大舌頭': '大舌頭', '雙彈瓦斯': '雙彈瓦斯',
  '鐵甲犀牛': '獨角犀牛', '鐵甲暴龍': '鑽角犀獸', '吉利蛋': '吉利蛋', '袋獸': '袋獸', '袋龍': '袋獸',
  '海刺龍': '海刺龍', '寶石海星': '寶石海星', '魔牆人偶': '魔牆人偶', '飛天螳螂': '飛天螳螂',
  '電擊獸': '電擊獸', '鴨嘴火獸': '鴨嘴火獸', '大甲': '凱羅斯', '凱羅斯': '凱羅斯', '肯泰羅': '肯泰羅',
  '鯉魚王': '鯉魚王', '鯉魚龍': '暴鯉龍', '暴鯉龍': '暴鯉龍',
  '背背龍': '拉普拉斯', '乘龍': '拉普拉斯', '背背': '拉普拉斯', '百變怪': '百變怪',
  '伊貝': '伊布', '伊布': '伊布', '水精靈': '水伊布', '雷精靈': '雷伊布', '火精靈': '火伊布',
  '太陽精靈': '太陽伊布', '月精靈': '月亮伊布', '葉精靈': '葉伊布', '冰伊貝': '冰伊布', '冰精靈': '冰伊布', '仙子精靈': '仙子伊布',
  '多邊獸': '多邊獸', '菊石獸': '菊石獸', '鐮刀盔': '鐮刀盔', '化石翼龍': '化石翼龍',
  '卡比': '卡比獸', '卡比獸': '卡比獸', '急凍鳥': '急凍鳥', '閃電鳥': '閃電鳥', '火焰鳥': '火焰鳥',
  '迷你龍': '迷你龍', '哈克龍': '哈克龍', '啟暴龍': '快龍', '啓暴龍': '快龍', '肥大': '快龍', '快龍': '快龍',
  '超夢夢': '超夢', '超梦': '超夢', '超夢': '超夢', 'mewtwo': '超夢',
  '夢夢': '夢幻', '梦幻': '夢幻', '夢幻': '夢幻', 'mew': '夢幻',

  // Gen 2–4 Classics
  '菊草葉': '菊草葉', '火球鼠': '火球鼠', '火爆獸': '火爆獸', '小鋸鱷': '小鋸鱷', '大力鱷': '大力鱷',
  '叉字蝠': '叉字蝠', '電龍': '電龍', '瑪力露麗': '瑪力露麗', '胡說樹': '樹才怪',
  '波克比': '波克比', '波克基斯': '波克基斯', '赫拉克羅斯': '赫拉克羅斯', '巨鉗螳螂': '巨鉗螳螂',
  '黑魯加': '黑魯加', '刺龍王': '刺龍王', '班吉拉': '班基拉斯', '班基拉斯': '班基拉斯',
  '雷公': '雷公', '炎帝': '炎帝', '水君': '水君', '洛奇亞': '洛奇亞', '鳳王': '鳳王', '時拉比': '時拉比', '雪拉比': '時拉比',
  '木守宮': '木守宮', '蜥蜴王': '蜥蜴王', '火稚雞': '火稚雞', '火焰雞': '火焰雞', '水躍魚': '水躍魚', '巨沼怪': '巨沼怪',
  '拉魯拉絲': '拉魯拉絲', '沙奈': '沙奈朵', '沙奈朵': '沙奈朵', '艾路雷朵': '艾路雷朵',
  '波士可多拉': '波士可多拉', '沙漠蜻蜓': '沙漠蜻蜓', '美納斯': '美納斯', '阿勃梭魯': '阿勃梭魯',
  '暴飛龍': '暴飛龍', '巨金': '巨金怪', '巨金怪': '巨金怪', '拉帝亞斯': '拉帝亞斯', '拉帝歐斯': '拉帝歐斯',
  '海皇牙': '蓋歐卡', '蓋歐卡': '蓋歐卡', '古拉頓': '固拉多', '固拉多': '固拉多',
  '烈空座': '烈空坐', '裂空座': '烈空坐', '烈空坐': '烈空坐', '基拉祈': '基拉祈', '代歐奇希斯': '代歐奇希斯',
  '土台龜': '土台龜', '烈焰猴': '烈焰猴', '帝王拿波': '帝王拿波', '倫琴貓': '倫琴貓', '羅絲雷朵': '羅絲雷朵',
  '烈咬陸鯊': '烈咬陸鯊', '地龍': '烈咬陸鯊', '利奧路': '利歐路', '利歐路': '利歐路',
  '路卡': '路卡利歐', '路卡利奧': '路卡利歐', '露卡利奧': '路卡利歐', '路卡利歐': '路卡利歐',
  '波加曼': '波加曼', '瑪狃拉': '瑪狃拉', '自爆磁怪': '自爆磁怪', '波克基斯': '波克基斯',
  '帝牙盧卡': '帝牙盧卡', '帕路奇亞': '帕路奇亞', '騎拉帝納': '騎拉帝納', '達克萊伊': '達克萊伊', '創世神': '阿爾宙斯', '阿爾宙斯': '阿爾宙斯',

  // Gen 5–9 Favorites
  '君主蛇': '君主蛇', '索羅亞克': '索羅亞克', '雙斧戰龍': '雙斧戰龍', '水晶燈火靈': '水晶燈火靈', '火神蛾': '火神蛾',
  '三首惡龍': '三首惡龍', '萊希拉姆': '萊希拉姆', '捷克羅姆': '捷克羅姆', '酋雷姆': '酋雷姆',
  '忍蛙': '甲賀忍蛙', '甲賀忍蛙': '甲賀忍蛙', '小智忍蛙': '小智版甲賀忍蛙', '小智版忍蛙': '小智版甲賀忍蛙', 'greninja': '甲賀忍蛙',
  '烈箭鷹': '烈箭鷹', '堅盾劍怪': '堅盾劍怪', '黏美龍': '黏美龍', '哲爾尼亞斯': '哲爾尼亞斯', '伊裴爾塔爾': '伊裴爾塔爾', '基格爾德': '基格爾德',
  '狙射樹梟': '狙射樹梟', '咆哮虎': '熾焰咆哮虎', '火貓': '熾焰咆哮虎', '火老虎': '熾焰咆哮虎', '熾焰咆哮虎': '熾焰咆哮虎', 'incineroar': '熾焰咆哮虎',
  '西獅海壬': '西獅海壬', '弱丁魚': '弱丁魚', '若丁魚': '弱丁魚', '謎擬Q': '謎擬Q', '謎擬丘': '謎擬Q',
  '鬃岩狼人': '鬃岩狼人', '索爾迦雷歐': '索爾迦雷歐', '露奈雅拉': '露奈雅拉', '奈克洛茲瑪': '奈克洛茲瑪', '捷拉奧拉': '捷拉奧拉', '電貓': '捷拉奧拉',
  '大猩猩': '轟擂金剛猩', '轟擂金剛猩': '轟擂金剛猩', '火兔': '閃焰王牌', '閃焰王牌': '閃焰王牌', '千面避役': '千面避役',
  '鋼鎧鴉': '鋼鎧鴉', '多龍': '多龍巴魯托', '多龍巴魯托': '多龍巴魯托', '劍狗': '蒼響', '蒼響': '蒼響', '盾狗': '藏瑪然特', '藏瑪然特': '藏瑪然特',
  '無極汰那': '無極汰那', '武道熊師': '武道熊師', '蕾冠王': '蕾冠王',
  '假面喵': '魔幻假面喵', '魔幻假面喵': '魔幻假面喵', '骨紋巨聲鱷': '骨紋巨聲鱷', '狂歡浪舞鴨': '狂歡浪舞鴨',
  '紅蓮鎧騎': '紅蓮鎧騎', '蒼炎刃鬼': '蒼炎刃鬼', '賽富豪': '賽富豪', '戟脊龍': '戟脊龍', '巨鍛匠': '巨鍛匠',
  '故勒頓': '故勒頓', '密勒頓': '密勒頓', 'miraidon': '密勒頓', 'koraidon': '故勒頓',
  '厄鬼椪': '厄鬼椪', 'ogerpon': '厄鬼椪', '太樂巴戈斯': '太樂巴戈斯', 'terapagos': '太樂巴戈斯',

  // v5.6+ Anime / Story / Meme / Boss Nicknames
  '池塘霸主': '弱丁魚 (魚群形態)', '霸主弱丁魚': '弱丁魚 (魚群形態)', '霸主魚': '弱丁魚 (魚群形態)', '魚群': '弱丁魚 (魚群形態)', '魚群形態': '弱丁魚 (魚群形態)',
  '羊駝': '阿爾宙斯', '神獸羊駝': '阿爾宙斯', '創世羊駝': '阿爾宙斯',
  '海神': '洛奇亞', '海之神': '洛奇亞',
  '天空龍': '烈空坐', '天空之神': '烈空坐',
  '大地之神': '固拉多', '唔識飛': '固拉多',
  '海洋之神': '蓋歐卡', '胖頭魚': '蓋歐卡',
  '時間之神': '帝牙盧卡', '空間之神': '帕路奇亞', '反轉之神': '騎拉帝納', '冥王龍': '騎拉帝納', '噩夢神': '達克萊伊',
  '太陽神': '索爾迦雷歐', '月亮神': '露奈雅拉', '光輝大神': '究極奈克洛茲瑪',
  '生命之神': '哲爾尼亞斯', '破壞之神': '伊裴爾塔爾', '秩序之神': '基格爾德',
  '智爺忍蛙': '小智版甲賀忍蛙', '羈絆忍蛙': '小智版甲賀忍蛙',
  '黑噴': '超級噴火龍 X', '噴火龍x': '超級噴火龍 X', '噴火龍y': '超級噴火龍 Y',
  '肥皮卡丘': '超極巨化皮卡丘', '超極巨比卡超': '超極巨化皮卡丘', '皮神': '皮卡丘',
  '宇宙第一咆哮虎': '熾焰咆哮虎', '雙打之王': '熾焰咆哮虎',
  '廚鯊': '烈咬陸鯊', '波導勇者': '路卡利歐', '畫皮': '謎擬Q',
  '未來神': '密勒頓', '紫神': '密勒頓', '古代神': '故勒頓', '朱神': '故勒頓',
  '鬼面具': '厄鬼椪', '面具鬼': '厄鬼椪', '太晶龜': '太樂巴戈斯', '星晶龜': '太樂巴戈斯'
};

// Simplified -> Traditional normalization table for common Pokémon characters
const S2T_MAP = {
  '喷': '噴', '龙': '龍', '龟': '龜', '鱼': '魚', '梦': '夢', '猫': '貓', '鸟': '鳥', '兽': '獸',
  '电': '電', '风': '風', '马': '馬', '飞': '飛', '铁': '鐵', '钢': '鋼', '恶': '惡', '宝': '寶',
  '炽': '熾', '贺': '賀', '剑': '劍', '苍': '蒼', '响': '響', '乐': '樂', '诡': '詭', '万': '萬',
  '狮': '獅', '鹰': '鷹', '鳄': '鱷', '鸭': '鴨', '鸡': '雞', '猴': '猴', '狼': '狼', '鲸': '鯨',
  '极': '極', '级': '級', '进': '進', '变': '變', '形态': '形態', '态': '態', '双': '雙', '无': '無',
  '达': '達', '拉': '拉', '亚': '亞', '欧': '歐', '奥': '奧', '尔': '爾', '玛': '瑪', '兰': '蘭',
  '红': '紅', '蓝': '藍', '绿': '綠', '黑': '黑', '白': '白', '黄': '黃', '金': '金', '银': '銀',
  '发': '發', '击': '擊', '轰': '轟', '闪': '閃', '焰': '焰', '炽': '熾', '斩': '斬', '铠': '鎧',
  '骑': '騎', '战': '戰', '霸': '霸', '王': '王', '叶': '葉', '草': '草', '花': '花', '种': '種',
  '异': '異', '壳': '殼', '谜': '謎', '拟': '擬', '海': '海', '顿': '頓', '顿': '頓', '罗': '羅'
};

export function toTraditionalZh(str) {
  if (!str) return '';
  let out = '';
  for (const ch of String(str)) {
    out += S2T_MAP[ch] || ch;
  }
  return out;
}

// Cantonese + Mandarin homophone & near-homophone groups for ultra-forgiving voice/typo matching
const PHONETIC_GROUPS = [
  ['miao', '妙廟苗喵描秒渺'],
  ['wa',   '蛙哇娃挖窪瓦畫'],
  ['hua',  '花化華話樺'],
  ['ruo',  '弱若藥約躍岳'],
  ['ding', '丁釘叮訂頂定鼎'],
  ['yu',   '魚余餘於于娛漁語雨羽玉宇育'],
  ['jia',  '甲夾加家嘉假賈價佳'],
  ['he',   '賀河何和荷合盒核赫'],
  ['ren',  '忍認任人仁刃韌'],
  ['chi',  '熾赤翅齒尺池持遲吃'],
  ['yan',  '焰炎煙燕驗艷嚴鹽岩眼顏'],
  ['pao',  '咆跑炮泡袍包豹飽'],
  ['xiao', '哮笑校孝效肖小曉消'],
  ['hu',   '虎苦古鼓胡湖狐壺護互'],
  ['pi',   '皮比俾彼披疲脾備鼻碧'],
  ['ka',   '卡迦咖喀'],
  ['qiu',  '丘超秋球求抽丑邱'],
  ['lu',   '路露魯盧陸鹿綠錄濾'],
  ['li',   '利力立麗理里李離黎莉厘'],
  ['ou',   '歐奧澳偶嘔謳'],
  ['pen',  '噴盆分粉奔本'],
  ['huo',  '火貨夥伙霍'],
  ['long', '龍隆濃農籠弄'],
  ['chao', '超招朝潮昭照炒'],
  ['meng', '夢猛蒙盟孟萌'],
  ['lie',  '烈裂列獵劣'],
  ['kong', '空孔恐控公功攻'],
  ['zuo',  '坐座左佐做作'],
  ['gu',   '固故顧骨谷孤姑'],
  ['la',   '拉喇臘辣藍蘭啦'],
  ['duo',  '多朵躲度都渡奪'],
  ['gai',  '蓋改概開凱海該'],
  ['geng', '耿更梗耕硬'],
  ['gui',  '鬼龜歸貴軌桂詭'],
  ['shui', '水睡誰瑞稅'],
  ['jian', '箭劍建見健件間尖堅'],
  ['mi',   '密蜜米謎迷彌咪'],
  ['le',   '勒樂洛落羅螺'],
  ['dun',  '頓盾敦墩豚屯'],
  ['e',    '厄餓惡額鵝阿'],
  ['peng', '椪碰棚朋彭膨'],
  ['tai',  '太泰大代帶戴台'],
  ['ba',   '巴八霸爸芭帕把'],
  ['ge',   '戈哥歌格葛個'],
  ['si',   '斯思絲獅師詩四死私'],
  ['sha',  '沙紗砂殺傻鯊'],
  ['nai',  '奈奶耐乃'],
  ['jie',  '傑杰捷潔結節姐解'],
  ['ni',   '尼泥你妮擬逆'],
  ['yi',   '伊一依衣醫藝異億義意'],
  ['bu',   '布步部補捕不堡'],
  ['lei',  '雷類淚壘累蕾'],
  ['kuai', '快塊筷怪'],
  ['qi',   '奇啟啓起氣七七期騎企'],
  ['zhong','種中忠鐘終重眾'],
  ['zi',   '子紫字自資姿茲'],
  ['cao',  '草操曹槽超'],
  ['cang', '蒼倉藏昌常長'],
  ['xiang','響想向象像相香鄉']
];

const CHAR_TO_PHONETIC = {};
PHONETIC_GROUPS.forEach(([token, chars]) => {
  for (const ch of chars) {
    if (!CHAR_TO_PHONETIC[ch]) CHAR_TO_PHONETIC[ch] = token;
  }
});

export function toPhoneticTokens(str) {
  const trad = toTraditionalZh(str).toLowerCase().replace(/[\s\-_()（）·•、，。！？!?.]/g, '');
  const tokens = [];
  for (const ch of trad) {
    tokens.push(CHAR_TO_PHONETIC[ch] || ch);
  }
  return tokens;
}

export function toPhoneticKey(str) {
  return toPhoneticTokens(str).join('-');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function tokenArrayDistance(arrA, arrB) {
  const m = arrA.length;
  const n = arrB.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = arrA[i - 1] === arrB[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function isSubsequence(needle, haystack) {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
}

export function normalizeQueryV55(raw) {
  let q = toTraditionalZh((raw || '').trim()).replace(/[。，、！？!?,.\s]+/g, '');
  q = q.replace(/^(我要搵|幫我搵|我想搵|搵下|搵|我要|派出|揀|搜尋|查一下|查下|寶可夢|寵物小精靈|精靈)/g, '');
  if (!q) return '';
  const low = q.toLowerCase();
  if (HK_POKEMON_ALIASES_V55[low]) return HK_POKEMON_ALIASES_V55[low];
  if (HK_POKEMON_ALIASES_V55[q]) return HK_POKEMON_ALIASES_V55[q];
  for (const [alias, official] of Object.entries(HK_POKEMON_ALIASES_V55)) {
    if (alias.length >= 2 && q.includes(alias)) return official;
  }
  return q;
}

/**
 * Score how well a Pokémon entry matches a user's raw text/voice query.
 * Returns { score: number, matchType: 'exact'|'alias'|'contains'|'phonetic'|'fuzzy'|'none' }.
 * Higher score = better match; 0 = no match.
 */
export function scorePokemonMatch(entry, rawQuery) {
  const rawClean = toTraditionalZh((rawQuery || '').trim());
  if (!rawClean) return { score: 0, matchType: 'none' };

  const norm = normalizeQueryV55(rawClean);
  const lowRaw = rawClean.toLowerCase();
  const lowNorm = norm.toLowerCase();

  const baseName = toTraditionalZh(entry.name || '');
  const dispName = toTraditionalZh(entry.displayName || entry.name || '');
  const enName = (entry.en || '').toLowerCase();
  const idStr = String(entry.id || entry.dexId || '');
  const padId = idStr.padStart(4, '0');

  // 1. Exact ID or Exact Name / Alias
  if (idStr === rawClean || padId === rawClean) return { score: 1100, matchType: 'exact' };
  if (dispName === norm || dispName === rawClean) return { score: 1050, matchType: 'exact' };
  if (baseName === norm || baseName === rawClean) return { score: 1000, matchType: norm !== rawClean ? 'alias' : 'exact' };
  if (enName && (enName === lowNorm || enName === lowRaw)) return { score: 980, matchType: 'exact' };

  // 2. Direct substring match
  if (dispName.includes(norm) || baseName.includes(norm)) {
    const bonus = dispName.startsWith(norm) || baseName.startsWith(norm) ? 60 : 0;
    return { score: 820 + bonus - Math.min(40, dispName.length), matchType: norm !== rawClean ? 'alias' : 'contains' };
  }
  if (dispName.includes(rawClean) || baseName.includes(rawClean)) {
    return { score: 800, matchType: 'contains' };
  }
  if (enName && lowRaw.length >= 2 && (enName.includes(lowRaw) || enName.includes(lowNorm))) {
    return { score: 760, matchType: 'contains' };
  }

  // 3. Phonetic exact / substring match (Cantonese & Mandarin homophones!)
  const qTokens = toPhoneticTokens(norm);
  const bTokens = toPhoneticTokens(baseName);
  const dTokens = toPhoneticTokens(dispName);
  const qKey = qTokens.join('-');
  const bKey = bTokens.join('-');
  const dKey = dTokens.join('-');

  if (qTokens.length >= 2) {
    if (qKey === bKey || qKey === dKey) {
      return { score: 700, matchType: 'phonetic' };
    }
    if (bKey.includes(qKey) || dKey.includes(qKey)) {
      return { score: 640, matchType: 'phonetic' };
    }
  }

  // 4. Phonetic fuzzy edit distance <= 1 (handles 1-char voice/typo errors like 赤焰跑哮虎 / 露卡利奧 / 廟蛙花)
  if (qTokens.length >= 2 && Math.abs(qTokens.length - bTokens.length) <= 1) {
    const pDist = tokenArrayDistance(qTokens, bTokens);
    const maxAllowed = qTokens.length >= 4 ? 2 : 1;
    if (pDist <= maxAllowed) {
      return { score: 540 - pDist * 90, matchType: 'phonetic' };
    }
  }

  // 5. Character Levenshtein / Subsequence / Partial Character Overlap (e.g. 劈斬將軍 -> 仆斬將軍 & 劈斬司令!)
  if (norm.length >= 2) {
    if (Math.abs(norm.length - baseName.length) <= 1) {
      const cDist = levenshtein(norm, baseName);
      if (cDist <= 1) return { score: 480, matchType: 'fuzzy' };
    }
    if (isSubsequence(norm, dispName)) {
      return { score: 410, matchType: 'fuzzy' };
    }
    // Partial character & bigram overlap scoring (critical for mixed names like 劈斬將軍 -> 仆斬將軍 + 劈斬司令)
    const qChars = [...norm];
    const bChars = [...baseName];
    let charHits = 0;
    const bSet = new Set(bChars);
    qChars.forEach((ch) => { if (bSet.has(ch)) charHits++; });
    let bigramHits = 0;
    for (let i = 0; i < qChars.length - 1; i++) {
      if (baseName.includes(qChars[i] + qChars[i + 1])) bigramHits++;
    }
    const overlapRatio = charHits / Math.max(qChars.length, 1);
    if (bigramHits >= 1 || (charHits >= 2 && overlapRatio >= 0.48)) {
      return {
        score: Math.round(320 + overlapRatio * 220 + bigramHits * 95),
        matchType: 'fuzzy'
      };
    }
    // Phonetic token overlap fallback (handles mixed homophones + swapped characters)
    if (qTokens.length >= 2 && bTokens.length >= 2) {
      const bTokSet = new Set(bTokens);
      let tokHits = 0;
      qTokens.forEach((tk) => { if (bTokSet.has(tk)) tokHits++; });
      const tokRatio = tokHits / qTokens.length;
      if (tokHits >= 2 && tokRatio >= 0.5) {
        return { score: Math.round(280 + tokRatio * 180), matchType: 'phonetic' };
      }
    }
  }

  return { score: 0, matchType: 'none' };
}
