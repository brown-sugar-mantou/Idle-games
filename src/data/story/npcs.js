// V363：劇情 NPC。美術未到位前，立繪一律用既有 NPC 圖集的待機第 0 幀裁切（和新手引導的引路人同做法）；
// 之後有專屬立繪時，只要補上 portrait 欄位（檔案放 assets/story/portraits/）。
//   match：互動物件與這個 NPC 的對應（townId＋名稱）；place：只有「劇情專用 NPC」才有（在該主城放一個站樁 NPC）
export const STORY_NPCS = {
  herald: {
    name: '引路人', title: '登入落點', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_herald_idle_0', portrait: './assets/story/portraits/herald.webp',
    match: { town: 'town_plaza', names: ['引路人'] }, idle: ['十道門，十個錨。慢慢來，我陪你。'],
  },
  steward: {
    name: '議事官', title: '深淵議事廳', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_steward_idle_0', portrait: './assets/story/portraits/steward.webp',
    match: { town: 'town_plaza', names: ['議事官'], ids: ['hall'] }, idle: ['依規定，歸來者有任何發現都要回報議事廳。'],
  },
  hart: {
    name: '哈特·晨哨', title: '哨站老哨長', atlas: './assets/towns/atlas_town_npc_ch1', frame: 'ch1_npc_guard_idle_0', portrait: './assets/story/portraits/hart.webp',
    match: { town: 'town_ch1', names: ['哈特·晨哨'] },
    place: { town: 'town_ch1', frame: 'ch1_npc_guard', x: 2420, y: 1760, scale: 0.66, greeting: '外頭的火還沒亮起來……你看到了吧。' },
    idle: ['火還沒亮。不急，你先把外頭清乾淨。'],
  },
  chip: {
    name: '奇普', title: '黑市掮客', atlas: './assets/towns/atlas_town_npc_ch2', frame: 'ch2_npc_miner_idle_0', portrait: './assets/story/portraits/chip.webp',
    match: { town: 'town_ch2', names: ['奇普'] },
    place: { town: 'town_ch2', frame: 'ch2_npc_miner', x: 2082, y: 2161, scale: 0.66, greeting: '什麼都賣，只有謊話不賣。' }, idle: ['什麼都賣，只有謊話不賣。'],
  },
  matilda: {
    name: '書記瑪蒂爾達', title: '守夜人記帳員', atlas: './assets/towns/atlas_town_npc_ch3', frame: 'ch3_npc_chronicler_idle_0', portrait: './assets/story/portraits/matilda.webp',
    match: { town: 'town_ch3', names: ['書記瑪蒂爾達'] },
    place: { town: 'town_ch3', frame: 'ch3_npc_chronicler', x: 2164, y: 2181, scale: 0.66, greeting: '來，我替你翻到那一頁。' }, idle: ['來，我替你翻到那一頁。'],
  },
  bron: {
    name: '布隆·鐵砧', title: '矮人鍛造長', atlas: './assets/towns/atlas_town_npc_ch4', frame: 'ch4_npc_forgemaster_idle_0', portrait: './assets/story/portraits/bron.webp',
    match: { town: 'town_ch4', names: ['布隆·鐵砧'] },
    place: { town: 'town_ch4', frame: 'ch4_npc_forgemaster', x: 2082, y: 2079, scale: 0.66, greeting: '……過來。給你看個東西。' }, idle: ['……過來。給你看個東西。'],
  },
  izak: {
    name: '伊札克', title: '叛逃書記官', atlas: './assets/towns/atlas_town_npc_ch5', frame: 'ch5_npc_contractor_idle_0', portrait: './assets/story/portraits/izak.webp',
    match: { town: 'town_ch5', names: ['伊札克'] },
    place: { town: 'town_ch5', frame: 'ch5_npc_contractor', x: 1898, y: 2140, scale: 0.66, greeting: '契約我替你留著，沒人敢碰。' }, idle: ['契約我替你留著，沒人敢碰。'],
  },
  sigva: {
    name: '席格瓦', title: '極光薩滿', atlas: './assets/towns/atlas_town_npc_ch6', frame: 'ch6_npc_shaman_idle_0', portrait: './assets/story/portraits/sigva.webp',
    match: { town: 'town_ch6', names: ['席格瓦'] },
    place: { town: 'town_ch6', frame: 'ch6_npc_shaman', x: 1560, y: 2099, scale: 0.66, greeting: '光在唱歌，你聽見了嗎？' }, idle: ['光在唱歌，你聽見了嗎？'],
  },
  aruva: {
    name: '阿魯瓦', title: '沼澤薩滿', atlas: './assets/towns/atlas_town_npc_ch7', frame: 'ch7_npc_witchdoctor_idle_0', portrait: './assets/story/portraits/aruva.webp',
    match: { town: 'town_ch7', names: ['阿魯瓦'] },
    place: { town: 'town_ch7', frame: 'ch7_npc_witchdoctor', x: 1898, y: 2253, scale: 0.66, greeting: '你們叫它重生，我們叫它借貸。' }, idle: ['你們叫它重生，我們叫它借貸。'],
  },
  oren: {
    name: '奧倫博士', title: '浮空城首席工程師', atlas: './assets/towns/atlas_town_npc_ch8', frame: 'ch8_npc_engineer_idle_0', portrait: './assets/story/portraits/oren.webp',
    match: { town: 'town_ch8', names: ['奧倫博士'] },
    place: { town: 'town_ch8', frame: 'ch8_npc_engineer', x: 1959, y: 1509, scale: 0.66, greeting: '快來快來！儀器剛校準好！' }, idle: ['快來快來！儀器剛校準好！'],
  },
  margaret: {
    name: '瑪格麗特嬤嬤', title: '修道院長', atlas: './assets/towns/atlas_town_npc_ch9', frame: 'ch9_npc_nun_idle_0', portrait: './assets/story/portraits/margaret.webp',
    match: { town: 'town_ch9', names: ['瑪格麗特嬤嬤'] },
    place: { town: 'town_ch9', frame: 'ch9_npc_nun', x: 1918, y: 2243, scale: 0.66, greeting: '孩子，先來看看花園吧。' }, idle: ['孩子，先來看看花園吧。'],
  },
  neo: {
    name: '尼奧', title: '觀星者', atlas: './assets/towns/atlas_town_npc_ch10', frame: 'ch10_npc_scholar_idle_0', portrait: './assets/story/portraits/neo.webp',
    match: { town: 'town_ch10', names: ['尼奧'] },
    place: { town: 'town_ch10', frame: 'ch10_npc_scholar', x: 1898, y: 1679, scale: 0.66, greeting: '星象儀的正中央，是空的。' }, idle: ['星象儀的正中央，是空的。'],
  },
  seer: { name: '輪迴祭司', title: '輪迴祭壇', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_seer_idle_0', portrait: './assets/story/portraits/seer.webp', match: { town: 'town_plaza', names: ['輪迴祭司'] }, idle: ['結束不是終點，只是下一次的起點。'] },
  navigator: { name: '星門領航員', title: '星門傳送陣', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_navigator_idle_0', portrait: './assets/story/portraits/navigator.webp', match: { town: 'town_plaza', names: ['星門領航員'] }, idle: ['報上目的地，剩下的路我來走。'] },
  gurugar: { name: '咕嚕嘎·銅鏽', title: '哥布林酋長', icon: '💰', portrait: './assets/story/portraits/gurugar.webp', match: null, idle: [] },
  morris: { name: '莫瑞斯·長夜', title: '白骨領主', icon: '💀', portrait: './assets/story/portraits/morris.webp', match: null, idle: [] },
  kaldan: { name: '卡爾丹·熔心', title: '深淵伊弗利特', icon: '🔥', portrait: './assets/story/portraits/kaldan.webp', match: null, idle: [] },
  seresti: { name: '瑟蕾絲緹雅', title: '墮落大惡魔', icon: '😈', portrait: './assets/story/portraits/seresti.webp', match: null, idle: [] },
  ulr: { name: '烏爾·霜冠', title: '冰霜巨靈', icon: '❄️', portrait: './assets/story/portraits/ulr.webp', match: null, idle: [] },
  naga: { name: '娜嘉', title: '劇毒九頭蛇', icon: '🐍', portrait: './assets/story/portraits/naga.webp', match: null, idle: [] },
  teska: { name: '泰斯卡·雷樞', title: '雷神泰坦', icon: '⚡', portrait: './assets/story/portraits/teska.webp', match: null, idle: [] },
  silanos: { name: '席拉諾斯·薔薇', title: '吸血鬼領主', icon: '🌹', portrait: './assets/story/portraits/silanos.webp', match: null, idle: [] },
  finalstar: { name: '終星', title: '混沌星界泰坦', icon: '⭐', portrait: './assets/story/portraits/finalstar.webp', match: null, idle: [] },
  cyrus: { name: '賽勒斯·曙環', title: '環的締造者', icon: '👁️', portrait: './assets/story/portraits/cyrus.webp', poses: { shadow: './assets/story/portraits/cyrus_shadow.webp' }, match: null, idle: [] },
  forger: { name: '裂隙鍛造師', title: '黑曜鍛造所', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_forger_idle_0', portrait: './assets/story/portraits/forger.webp', match: { town: 'town_plaza', names: ['裂隙鍛造師'] }, idle: ['有空再來。'] },
  mixer: { name: '餘燼煉金師', title: '餘燼煉金坊', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_mixer_idle_0', portrait: './assets/story/portraits/mixer.webp', match: { town: 'town_plaza', names: ['餘燼煉金師'] }, idle: ['有空再來。'] },
  merchant: { name: '萬界商人', title: '萬界市集', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_merchant_idle_0', portrait: './assets/story/portraits/merchant.webp', match: { town: 'town_plaza', names: ['萬界商人'] }, idle: ['有空再來。'] },
  keeper: { name: '金庫管事', title: '深淵金庫', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_keeper_idle_0', portrait: './assets/story/portraits/keeper.webp', match: { town: 'town_plaza', names: ['金庫管事'] }, idle: ['有空再來。'] },
  marshal: { name: '懸賞官', title: '懸賞公告碑', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_marshal_idle_0', portrait: './assets/story/portraits/marshal.webp', match: { town: 'town_plaza', names: ['懸賞官'] }, idle: ['有空再來。'] },
  master: { name: '技能導師', title: '技能神殿', atlas: './assets/towns/atlas_town_npc_plaza', frame: 'plaza_npc_master_idle_0', portrait: './assets/story/portraits/master.webp', match: { town: 'town_plaza', names: ['技能導師'] }, idle: ['有空再來。'] },
  lauren: { name: '邊境督軍', title: '勞倫·霍克', icon: '🔥', portrait: './assets/story/portraits/lauren.webp', match: null, idle: [] },
  echo: { name: '回聲', title: '前一位歸來者', icon: '👥', portrait: './assets/story/portraits/echo.webp', match: null, idle: [] },
  sys: { name: '', title: '', icon: '', portrait: null, match: null, idle: [] },      // 旁白（無頭像）
};

/** 互動物件 → 劇情 NPC key（找不到回傳 null）。obj 是 TownScene.interactables 的元素 */
export function npcKeyOf(obj, townId) {
  if (!obj) return null;
  const sn = obj.data && obj.data.storyNpc;
  if (sn && STORY_NPCS[sn]) return sn;
  if (obj.id) for (const [k, n] of Object.entries(STORY_NPCS)) if (n.match && n.match.town === townId && n.match.ids && n.match.ids.includes(obj.id)) return k;   // 點議事廳建築＝找議事官
  const nm = (obj.data && ((obj.data.npc && obj.data.npc.name) || obj.data.name)) || '';
  if (!nm) return null;
  for (const [k, n] of Object.entries(STORY_NPCS)) if (n.match && n.match.town === townId && n.match.names.includes(nm)) return k;
  return null;
}

/** 某主城要額外放置的劇情 NPC */
export function storyNpcsForTown(townId) {
  return Object.entries(STORY_NPCS).filter(([, n]) => n.place && n.place.town === townId)
    .map(([k, n]) => ({ id: `story_${k}`, frame: n.place.frame, name: n.name, title: n.title, x: n.place.x, y: n.place.y, scale: n.place.scale || 0.62,
      greeting: n.place.greeting || '', action: 'story_talk', actionLabel: `與${n.name.split('·')[0]}交談`, actionData: { storyNpc: k } }));
}

/** 這個劇情 NPC 所在的主城 id（巡路用）；廣場 NPC 回 'town_plaza' */
export const npcTown = (k) => (STORY_NPCS[k] && STORY_NPCS[k].match && STORY_NPCS[k].match.town) || null;
