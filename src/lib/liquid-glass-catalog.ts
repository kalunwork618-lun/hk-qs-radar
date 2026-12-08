export type LiquidGlassCategory = "liquid" | "instrument" | "spatial";
export type StudioBackdrop = "dark" | "light";

export interface LiquidGlassItem {
  id: string;
  number: string;
  slug: string;
  src: string;
  titleZh: string;
  titleEn: string;
  category: LiquidGlassCategory;
  categoryLabel: string;
  studio: StudioBackdrop;
  engine: string;
  interactionHint: string;
  description: string;
  qsUseCase: string;
}

export const LIQUID_GLASS_CATEGORIES: Array<{
  key: "all" | LiquidGlassCategory;
  label: string;
  shortLabel: string;
}> = [
  { key: "all", label: "全部 12 款元件", shortLabel: "全部" },
  { key: "liquid", label: "液態玻璃折射 (7)", shortLabel: "液態玻璃" },
  { key: "instrument", label: "精密光學儀表 (3)", shortLabel: "光學儀表" },
  { key: "spatial", label: "3D 空間光學場 (2)", shortLabel: "3D 空間" },
];

export const LIQUID_GLASS_ITEMS: LiquidGlassItem[] = [
  {
    id: "01-liquid-dock",
    number: "01",
    slug: "01-liquid-dock",
    src: "/dinggao/01-liquid-dock/index.html",
    titleZh: "液態玻璃懸浮 Dock",
    titleEn: "WebGL2 Liquid Glass Floating Dock",
    category: "liquid",
    categoryLabel: "液態玻璃折射",
    studio: "light",
    engine: "WebGL2 SDF",
    interactionHint: "左右滑動／懸停檢視折射",
    description:
      "實時 WebGL2 凸透鏡 SDF 折射著色器，在極簡單色圖示之間產生平滑光學放大與液態張力過渡。",
    qsUseCase: "底部浮動工具列：快速切換雷達、3D 地圖與造價指數",
  },
  {
    id: "02-specular-command",
    number: "02",
    slug: "02-specular-command",
    src: "/dinggao/02-specular-command/index.html",
    titleZh: "光學高光指令欄",
    titleEn: "Optical Specular-Beam Command Bar",
    category: "instrument",
    categoryLabel: "精密光學儀表",
    studio: "dark",
    engine: "Canvas 2D Specular",
    interactionHint: "移動游標感應鏡面邊緣光束",
    description:
      "深色暗房風格指令輸入列，結合精準鏡面高光束邊緣照明與細膩的懸停物理回饋。",
    qsUseCase: "全站 ⌘K 法規／標書快搜指令欄高級視覺原型",
  },
  {
    id: "03-segmented-capsule",
    number: "03",
    slug: "03-segmented-capsule",
    src: "/dinggao/03-segmented-capsule/index.html",
    titleZh: "液態玻璃分段膠囊",
    titleEn: "WebGL2 Liquid Glass Segmented Capsule",
    category: "liquid",
    categoryLabel: "液態玻璃折射",
    studio: "light",
    engine: "WebGL2 RGB Dispersion",
    interactionHint: "點擊或左右拖曳切換分段",
    description:
      "內建 RGB 色散（1.12 / 1.00 / 0.88）的 WebGL2 分段控制器，切換頁籤時呈現真實水晶邊緣折射。",
    qsUseCase: "進行中招標／未來 4 季招標預報分段切換器",
  },
  {
    id: "04-damped-dial",
    number: "04",
    slug: "04-damped-dial",
    src: "/dinggao/04-damped-dial/index.html",
    titleZh: "精密阻尼旋鈕",
    titleEn: "Precision Damped Dial",
    category: "instrument",
    categoryLabel: "精密光學儀表",
    studio: "dark",
    engine: "Canvas 2D Physics",
    interactionHint: "按住拖曳旋轉 270° 刻度",
    description:
      "270 度精密儀表旋鈕，配備 60 道徑向刻度、發光天藍弧線與指數級旋轉阻尼手感。",
    qsUseCase: "估算風險係數／標書合約金額區間精調旋鈕",
  },
  {
    id: "05-liquid-magnifier",
    number: "05",
    slug: "05-liquid-magnifier",
    src: "/dinggao/05-liquid-magnifier/index.html",
    titleZh: "液態玻璃軌道放大鏡",
    titleEn: "WebGL2 Liquid Glass Orbital Magnifier",
    category: "liquid",
    categoryLabel: "液態玻璃折射",
    studio: "light",
    engine: "WebGL2 Spherical Lens",
    interactionHint: "拖曳球面透鏡檢視文字放大",
    description:
      "可自由拖曳的 WebGL2 球面玻璃透鏡，於高清字體上方呈現接近物理光學的邊緣彎曲與折射畸變。",
    qsUseCase: "高密度工程條文與招標編號局部光學檢視鏡",
  },
  {
    id: "06-dynamic-island",
    number: "06",
    slug: "06-dynamic-island",
    src: "/dinggao/06-dynamic-island/index.html",
    titleZh: "靈動島液態融合",
    titleEn: "WebGL2 Dynamic Island Liquid Morph",
    category: "liquid",
    categoryLabel: "液態玻璃折射",
    studio: "dark",
    engine: "WebGL2 Metaball + 2D",
    interactionHint: "點擊觸發膠囊與衛星環液態融合",
    description:
      "WebGL2 Smooth-Min 融球靈動島，疊加 Canvas 2D 實時頻譜介面與可分離的衛星光環。",
    qsUseCase: "頂部即時狀態膠囊：顯示政府數據同步與截標提醒",
  },
  {
    id: "07-dual-droplet",
    number: "07",
    slug: "07-dual-droplet",
    src: "/dinggao/07-dual-droplet/index.html",
    titleZh: "雙液滴光學透鏡",
    titleEn: "WebGL2 Dual-Droplet Optical SDF Lens",
    category: "liquid",
    categoryLabel: "液態玻璃折射",
    studio: "light",
    engine: "WebGL2 Smooth-Min SDF",
    interactionHint: "移動游標讓雙液滴融合與分離",
    description:
      "兩顆透明光學玻璃液滴透過 Smooth-Min SDF 在文字上方即時融合，並伴隨微弱天藍光暈。",
    qsUseCase: "雙指標對比（BWTPI 建築工程 vs BSTPI 屋宇裝備）概念互動",
  },
  {
    id: "08-vernier-scrubber",
    number: "08",
    slug: "08-vernier-scrubber",
    src: "/dinggao/08-vernier-scrubber/index.html",
    titleZh: "磁力游標精密刻度尺",
    titleEn: "Precision Magnetic Vernier Scrubber",
    category: "instrument",
    categoryLabel: "精密光學儀表",
    studio: "dark",
    engine: "Canvas 2D Magnetic",
    interactionHint: "左右拖曳體驗磁力刻度吸附",
    description:
      "類專業相機轉盤的游標刻度尺，內建磁力吸附阻尼與等寬數字即時讀數，質感極致克制。",
    qsUseCase: "12 個月／5 年物料與工人日薪時間軸精準拖曳尺",
  },
  {
    id: "09-fluid-toggle",
    number: "09",
    slug: "09-fluid-toggle",
    src: "/dinggao/09-fluid-toggle/index.html",
    titleZh: "液態玻璃流體開關",
    titleEn: "WebGL2 Liquid Glass Fluid Toggle",
    category: "liquid",
    categoryLabel: "液態玻璃折射",
    studio: "light",
    engine: "WebGL2 Velocity-Stretch",
    interactionHint: "點擊體驗速度拉伸流體切換",
    description:
      "按滑動速度動態拉伸形變的液態玻璃開關，兼具平滑鏡面高光與俐落清脆的狀態回饋。",
    qsUseCase: "地圖衛星視角／3D 建築物圖層切換開關",
  },
  {
    id: "10-gyro-resonator",
    number: "10",
    slug: "10-gyro-resonator",
    src: "/dinggao/10-gyro-resonator/index.html",
    titleZh: "3D 陀螺儀光學諧振器",
    titleEn: "3D Gyroscopic Optical Resonator",
    category: "spatial",
    categoryLabel: "3D 空間光學場",
    studio: "dark",
    engine: "Pure Canvas 3D",
    interactionHint: "移動游標改變三軸透視角度",
    description:
      "純 Canvas 3D 透視三軸光學陀螺儀，具備深度排序環圈渲染與脈衝高光效果，無需額外 3D 引擎。",
    qsUseCase: "HKQS Pulse 數據脈搏核心儀表與即時同步視覺中樞",
  },
  {
    id: "11-liquid-pill",
    number: "11",
    slug: "11-liquid-pill",
    src: "/dinggao/11-liquid-pill/index.html",
    titleZh: "液態玻璃形變操作膠囊",
    titleEn: "WebGL2 Liquid Glass Morphing Action Pill",
    category: "liquid",
    categoryLabel: "液態玻璃折射",
    studio: "light",
    engine: "WebGL2 Spring Metaball",
    interactionHint: "點擊觸發彈性過衝展開收合",
    description:
      "結合 Smooth SDF 融球融合與發布會級彈簧過衝曲線的液態玻璃操作膠囊，動效飽滿流暢。",
    qsUseCase: "一鍵匯出 CSV / 追蹤標書 / 分享報告的多動作浮動膠囊",
  },
  {
    id: "12-harmonic-wave",
    number: "12",
    slug: "12-harmonic-wave",
    src: "/dinggao/12-harmonic-wave/index.html",
    titleZh: "3D 諧振微點波場",
    titleEn: "3D Harmonic Micro-Dot Wave Field",
    category: "spatial",
    categoryLabel: "3D 空間光學場",
    studio: "dark",
    engine: "Pure Canvas 3D",
    interactionHint: "移動游標引導波場景深照明",
    description:
      "透視投影 3D 微點矩陣隨諧振波紋起伏，並隨游標位置產生景深光照，特別適合作為高級網站首屏背景。",
    qsUseCase: "本頁頂部 Hero 全幅動態景深背景與高階簡報視覺舞台",
  },
];
