import { detectDevbContractorGroup } from "@/lib/format";
import { resolveTenderCoordinates } from "@/lib/hk-geo";
import { DEPARTMENT_LABELS, DepartmentCode, TenderItem, TenderStatus } from "@/types/radar";

function addDays(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function formatDateYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatClosingHkIso(date: Date): string {
  return `${formatDateYmd(date)}T12:00:00+08:00`;
}

function deriveStatus(closingDaysFromNow: number, explicitStatus?: TenderStatus): TenderStatus {
  if (explicitStatus) return explicitStatus;
  if (closingDaysFromNow < 0) return "Closed";
  if (closingDaysFromNow <= 7) return "Closing Soon";
  return "Open";
}

interface BaselineTenderSeed {
  id: string;
  tenderRef: string;
  title: string;
  titleEn: string;
  department: DepartmentCode;
  category: TenderItem["category"];
  contractType: TenderItem["contractType"];
  publishDaysOffset: number;
  closingDaysOffset: number;
  explicitStatus?: TenderStatus;
  estimatedValueHKD?: number | null;
  contractorGroup: string;
  location: string;
  contactOfficer: string;
  sourceUrl: string;
  summary: string;
  keyScope: string[];
  bookmarked?: boolean;
}

const BASELINE_SEEDS: BaselineTenderSeed[] = [
  {
    id: "archsd-ss-n504",
    tenderRef: "SS N504",
    title: "啟德發展區新社區綜合大樓及地區康健中心設計及建造工程",
    titleEn: "Design and Construction of Joint-User Complex and District Health Centre at Kai Tak",
    department: "ArchSD",
    category: "Building",
    contractType: "Design & Build",
    publishDaysOffset: -18,
    closingDaysOffset: 4,
    contractorGroup: "Group C (Confirmed) — Buildings",
    location: "九龍啟德第 1F 區",
    contactOfficer: "高級工料測量師 陳志豪先生 (ArchSD QS Branch)",
    sourceUrl: "https://www.archsd.gov.hk/tc/tenders-notices/works.html",
    summary:
      "採用組裝合成建築法 (MiC) 及建築信息模擬 (BIM) 興建 12 層高聯用大樓，設有地區康健中心、長者日間護理中心及公眾停車場。",
    keyScope: [
      "地基、地下室及 12 層上蓋建築工程（總建築樓面面積約 28,500 平方米）",
      "MiC 模組化預製單元製造、運輸及吊裝",
      "全套屋宇裝備 (BSI) 及綠建環評 (BEAM Plus) 鉑金級節能系統",
      "外圍景觀園藝及無障礙行人接駁通道",
    ],
    bookmarked: true,
  },
  {
    id: "archsd-tc-n912",
    tenderRef: "TC N912",
    title: "港島及離島區政府建築物定期保養及小型改善工程合約 (2026-2029)",
    titleEn: "Term Contract for Maintenance and Minor Improvement Works to Government Buildings (HK Island & Islands)",
    department: "ArchSD",
    category: "Term Contract",
    contractType: "NEC4 TSC",
    publishDaysOffset: -12,
    closingDaysOffset: 11,
    contractorGroup: "Group C — Buildings",
    location: "香港島及離島區",
    contactOfficer: "項目工料測量師 李詠詩女士 (ArchSD Property Services)",
    sourceUrl: "https://www.archsd.gov.hk/tc/tenders-notices/works.html",
    summary:
      "為期 36 個月的 NEC4 定期服務合約 (Option A)，涵蓋政府辦公大樓、市政大廈及文康設施的建築結構維修及翻新。",
    keyScope: [
      "日常緊急維修及預防性保養工程指令 (Task Orders)",
      "外牆混凝土修葺、防水層重鋪及窗戶檢驗",
      "消防安全改善及無障礙通道升級工程",
    ],
  },
  {
    id: "cedd-ne-2026-03",
    tenderRef: "NE/2026/03",
    title: "古洞北新發展區餘下階段地盤平整及基礎設施工程 — 第三期",
    titleEn: "Kwu Tung North New Development Area Remaining Phase — Site Formation and Infrastructure Works (Stage 3)",
    department: "CEDD",
    category: "Civil",
    contractType: "NEC4 ECC",
    publishDaysOffset: -21,
    closingDaysOffset: 6,
    contractorGroup: "Group C (Confirmed) — Site Formation / Roads & Drainage",
    location: "北部都會區古洞北",
    contactOfficer: "總工程師 黃家樂先生 (CEDD North Development Office)",
    sourceUrl: "https://www.cedd.gov.hk/tc/tender-notices/contracts/index.html",
    summary:
      "北部都會區重點基建項目，採用 NEC4 ECC Option C（目標合約連工程量清單），涵蓋約 34 公頃土地平整、主幹道及共同溝設施。",
    keyScope: [
      "約 34 公頃土地平整、土方開挖及護土牆建造",
      "雙程雙線區域主幹道、單車徑及兩座行車天橋",
      "區域供冷系統 (DCS) 管道預留及雨水蓄洪池工程",
      "數碼工程監督系統 (DWSS) 及碳排放追蹤管理",
    ],
    bookmarked: true,
  },
  {
    id: "cedd-ge-2026-07",
    tenderRef: "GE/2026/07",
    title: "長遠防治山泥傾瀉計劃 — 新界東及西貢區天然山坡緩減及人造斜坡鞏固工程",
    titleEn: "Landslip Prevention and Mitigation Programme — Natural Terrain Hazard Mitigation Works in NT East & Sai Kung",
    department: "CEDD",
    category: "Slope & Geotech",
    contractType: "NEC4 ECC",
    publishDaysOffset: -9,
    closingDaysOffset: 16,
    contractorGroup: "Specialist — Landslip Preventive / Remedial Works",
    location: "新界東及西貢區（共 22 幅斜坡）",
    contactOfficer: "高級土力工程師 鄧偉明先生 (GEO / CEDD)",
    sourceUrl: "https://www.cedd.gov.hk/tc/tender-notices/contracts/index.html",
    summary:
      "為 16 幅政府人造斜坡進行土釘鞏固及表面排水改善，並於 6 個天然山坡集水區建造柔性防護網及剛性泥石壩。",
    keyScope: [
      "泥釘鑽孔灌漿及坡面噴漿／生態植生護坡",
      "高強度柔性泥石流防護屏障安裝",
      "斜坡監測儀器及遠程傾角感測系統",
    ],
  },
  {
    id: "dsd-dc-2026-08",
    tenderRef: "DC/2026/08",
    title: "沙田污水處理廠搬遷往岩洞 — 第三期污水處理設施及機電安裝工程",
    titleEn: "Relocation of Sha Tin Sewage Treatment Works to Caverns — Stage 3 Treatment Facilities & E&M Works",
    department: "DSD",
    category: "E&M",
    contractType: "NEC4 ECC",
    publishDaysOffset: -25,
    closingDaysOffset: 3,
    contractorGroup: "Group C (Confirmed) — Civil & E&M Joint Venture",
    location: "沙田女婆山岩洞工地",
    contactOfficer: "高級工程師 張俊傑先生 (DSD Sewage Services Branch)",
    sourceUrl: "https://www.dsd.gov.hk/TC/Tender_Notices/Current_Tenders/index.html",
    summary:
      "於已開挖之女婆山岩洞內建造薄膜生物反應器 (MBR) 處理池、除臭系統及沼氣熱電聯產機組，屬高技術機電與土木混合合約。",
    keyScope: [
      "岩洞內鋼筋混凝土處理池及內部通道建築",
      "每日處理量 340,000 立方米之 MBR 薄膜及鼓風機組供應與安裝",
      "高壓配電、SCADA 自動化監控及岩洞通風系統",
    ],
    bookmarked: true,
  },
  {
    id: "dsd-dc-2026-14",
    tenderRef: "DC/2026/14",
    title: "黃大仙及觀塘區雨水排放系統改善工程 — 地下蓄洪池建造",
    titleEn: "Drainage Improvement Works in Wong Tai Sin and Kwun Tong — Underground Stormwater Storage Tank",
    department: "DSD",
    category: "Civil",
    contractType: "NEC4 ECC",
    publishDaysOffset: -7,
    closingDaysOffset: 19,
    contractorGroup: "Group C — Roads & Drainage",
    location: "九龍黃大仙摩士公園及觀塘區",
    contactOfficer: "工程師 鄭嘉敏女士 (DSD Drainage Projects Division)",
    sourceUrl: "https://www.dsd.gov.hk/TC/Tender_Notices/Current_Tenders/index.html",
    summary:
      "建造容量達 45,000 立方米的地下蓄洪池及相關截流箱形暗渠，提升東九龍面對極端暴雨的防洪標準至 200 年一遇。",
    keyScope: [
      "地下連續牆 (Diaphragm Wall) 支護及深層基坑開挖",
      "45,000 立方米地下蓄洪池及抽水泵房建造",
      "地面公園復修及智能水位預警系統",
    ],
  },
  {
    id: "ha-2026-0142",
    tenderRef: "HA/2026/0142",
    title: "屯門第 54 區第 3 及 4A 號地盤公營房屋發展計劃建築工程",
    titleEn: "Construction of Public Housing Development at Tuen Mun Area 54 Sites 3 & 4A",
    department: "HA",
    category: "Building",
    contractType: "GCC Lump Sum",
    publishDaysOffset: -15,
    closingDaysOffset: 9,
    contractorGroup: "HA List — NW2 (New Works Group 2)",
    location: "新界屯門第 54 區",
    contactOfficer: "高級工料測量師 許志明先生 (Housing Department)",
    sourceUrl: "https://www.housingauthority.gov.hk/tc/business-partnerships/tenders/index.html",
    summary:
      "興建 4 座 38 至 41 層高非標準設計公營房屋大廈（提供約 3,680 個單位）、零售設施、幼稚園及有蓋行人天橋。",
    keyScope: [
      "4 座高層住宅上蓋建築（採用預製組件及 MiC 廚廁模組）",
      "商場平台、社福設施及地下停車場",
      "指定分包合約 (NSC) 協調：升降機、消防、冷氣及電氣裝置",
    ],
  },
  {
    id: "ha-2026-0188",
    tenderRef: "HA/2026/0188",
    title: "九龍西區公共屋邨升降機現代化及更換工程（2026/27 年度）",
    titleEn: "Lift Modernization and Replacement Works for Public Rental Housing Estates in Kowloon West (2026/27)",
    department: "HA",
    category: "E&M",
    contractType: "GCC Lump Sum",
    publishDaysOffset: -5,
    closingDaysOffset: 24,
    contractorGroup: "HA List — Lift & Escalator Contractors",
    location: "深水埗、長沙灣及石硤尾公共屋邨",
    contactOfficer: "屋宇裝備工程師 蔡文傑先生 (Housing Department)",
    sourceUrl: "https://www.housingauthority.gov.hk/tc/business-partnerships/tenders/index.html",
    summary:
      "分階段更換 6 個公共屋邨共 42 部機齡超過 25 年的載客升降機，提升能源效益及加裝雙重制動安全裝置。",
    keyScope: [
      "42 部載客升降機拆除、供貨、安裝及機電署驗收",
      "永磁同步無齒輪曳引機及再生制動節能裝置",
      "12 個月保養期及住戶臨時無障礙支援安排",
    ],
  },
  {
    id: "hyd-2026-11",
    tenderRef: "HY/2026/11",
    title: "十一號幹線（元朗至北大嶼山段）掃管笏連接路及高架橋建造工程",
    titleEn: "Route 11 (Section between Yuen Long and North Lantau) — So Kwun Wat Link Road and Viaducts",
    department: "HyD",
    category: "Civil",
    contractType: "NEC4 ECC",
    publishDaysOffset: -20,
    closingDaysOffset: 5,
    contractorGroup: "Group C (Confirmed) — Roads & Drainage",
    location: "屯門掃管笏至大欖涌",
    contactOfficer: "總工程師 羅志強先生 (HyD Major Works Project Management Office)",
    sourceUrl: "https://www.hyd.gov.hk/tc/tender_notices/contracts/index.html",
    summary:
      "建造長約 3.2 公里雙程三線高架行車天橋、隔音屏障及交匯處改建工程，連接大欖涌隧道口與屯門公路。",
    keyScope: [
      "預應力混凝土箱形節段橋面 (Precast Segmental Viaduct) 建造",
      "大口徑鑽孔樁基礎及橋墩施工",
      "半封閉式隔音罩、智能交通管制及監察系統 (TCSS)",
    ],
  },
  {
    id: "hyd-2026-19",
    tenderRef: "HY/2026/19",
    title: "九龍區公共道路及附屬結構管理及維修定期合約 (2026-2030)",
    titleEn: "Management and Maintenance of Public Roads in Kowloon (2026-2030)",
    department: "HyD",
    category: "Maintenance",
    contractType: "NEC4 TSC",
    publishDaysOffset: -10,
    closingDaysOffset: 28,
    contractorGroup: "Group C — Roads & Drainage",
    location: "九龍東及九龍西各區主幹道",
    contactOfficer: "高級工程師 林佩儀女士 (HyD Urban Region)",
    sourceUrl: "https://www.hyd.gov.hk/tc/tender_notices/contracts/index.html",
    summary:
      "涵蓋九龍區公共道路路面重鋪、伸縮縫更換、行人天橋結構維修及 24 小時緊急路陷搶修服務。",
    keyScope: [
      "低噪音瀝青路面刨鋪及高摩擦防滑塗層",
      "橋樑伸縮縫、支座及護欄定期檢測與更換",
      "AI 路面裂縫巡檢車數據整合及派單管理",
    ],
  },
  {
    id: "wsd-2026-05",
    tenderRef: "5/WSD/26",
    title: "將軍澳海水化淡廠第二階段擴建前期水管敷設及配水庫工程",
    titleEn: "Tseung Kwan O Desalination Plant Stage 2 Expansion — Advance Water Mains and Service Reservoir",
    department: "WSD",
    category: "Waterworks",
    contractType: "NEC4 ECC",
    publishDaysOffset: -14,
    closingDaysOffset: 13,
    contractorGroup: "Group C (Confirmed) — Waterworks",
    location: "將軍澳第 137 區及調景嶺",
    contactOfficer: "高級工程師 吳國榮先生 (WSD Consultants Management Division)",
    sourceUrl: "https://www.wsd.gov.hk/tc/tenders-contracts-and-consultancies/contracts/tender/index.html",
    summary:
      "敷設直徑 1,400 毫米球墨鑄鐵食水主幹管約 6.8 公里，並擴建將軍澳高地食水配水庫以配合海水化淡廠二期投產。",
    keyScope: [
      "6.8 公里 DN1400 食水主幹管敷設（含無坑挖掘頂管段）",
      "新增 30,000 立方米食水配水庫及壓力管理閥室",
      "智管網 (Water Intelligent Network) 聲學測漏及流量監測儀安裝",
    ],
  },
  {
    id: "devb-2026-02",
    tenderRef: "DEVB/ET/2026/02",
    title: "工務工程電子招標及數碼工程量清單 (e-BQ) 共通數據環境升級及實施服務",
    titleEn: "Enhancement and Implementation of Common Data Environment & Digital e-BQ Platform for Public Works",
    department: "DevB",
    category: "Building",
    contractType: "GCC Remeasurement",
    publishDaysOffset: -11,
    closingDaysOffset: 17,
    contractorGroup: "DevB Approved Consultants & Systems Integrators",
    location: "香港特別行政區政府工務部門（跨部門）",
    contactOfficer: "總助理秘書長（工務） 劉子健先生 (DevB Works Branch)",
    sourceUrl: "https://www.devb.gov.hk/tc/tender_notices/index.html",
    summary:
      "配合《香港標準工程量計算規則 (HKSMM4 Revised)》及 BIM 5D 造價掛鉤標準，升級跨工務部門電子標書與工程量清單審核平台。",
    keyScope: [
      "HKSMM4 數碼編碼庫與 BIM 模型自動算量介面開發",
      "NEC4 補償事件 (CE) 及造價指標數據分析儀表板",
      "跨部門（ArchSD/CEDD/DSD/HyD/WSD）招標數據開放 API 整合",
    ],
  },
  {
    id: "wsd-2025-18",
    tenderRef: "18/WSD/25",
    title: "新界北區鄉村供水管網改善及智管網分區計量工程",
    titleEn: "Water Supply Network Improvement and District Metering Areas in North New Territories",
    department: "WSD",
    category: "Waterworks",
    contractType: "NEC4 ECC",
    publishDaysOffset: -45,
    closingDaysOffset: -6,
    explicitStatus: "Closed",
    contractorGroup: "Group B — Waterworks",
    location: "上水、粉嶺及打鼓嶺",
    contactOfficer: "工程師 梁耀輝先生 (WSD New Territories East Region)",
    sourceUrl: "https://www.wsd.gov.hk/tc/tenders-contracts-and-consultancies/contracts/tender/index.html",
    summary: "更換老化鍍鋅水管並設立 18 個智管網分區計量區，降低爆喉風險及滲漏率。",
    keyScope: [
      "約 11 公里食水喉管更換工程",
      "18 套分區計量流量計及減壓閥井建造",
    ],
  },
  {
    id: "archsd-ss-m519",
    tenderRef: "SS M519",
    title: "東涌新市鎮擴展區（東）新建 30 班小學設計及建造工程",
    titleEn: "Design and Construction of a 30-Classroom Primary School at Tung Chung New Town Extension (East)",
    department: "ArchSD",
    category: "Building",
    contractType: "Design & Build",
    publishDaysOffset: -62,
    closingDaysOffset: -18,
    explicitStatus: "Awarded",
    contractorGroup: "Group C — Buildings",
    location: "大嶼山東涌東第 89 區",
    contactOfficer: "高級工料測量師 潘慧敏女士 (ArchSD)",
    sourceUrl: "https://www.archsd.gov.hk/tc/tenders-notices/works.html",
    summary: "已批出合約：興建 7 層高標準 30 班小學校舍，連同禮堂、空中花園及太陽能光伏系統。",
    keyScope: [
      "校舍上蓋及樁基工程（總樓面面積 11,200 平方米）",
      "MiC 課室及機電裝備一體化安裝",
    ],
  },
];

export function buildBaselineTenders(referenceDate = new Date()): TenderItem[] {
  const nowIso = referenceDate.toISOString();

  return BASELINE_SEEDS.map((seed) => {
    const publishDate = formatDateYmd(addDays(referenceDate, seed.publishDaysOffset));
    const closingDate = formatClosingHkIso(addDays(referenceDate, seed.closingDaysOffset));
    const status = deriveStatus(seed.closingDaysOffset, seed.explicitStatus);
    const hasOfficialValue =
      seed.estimatedValueHKD !== undefined &&
      seed.estimatedValueHKD !== null &&
      seed.estimatedValueHKD > 0;
    const hasDevbBand = Boolean(detectDevbContractorGroup(seed.contractorGroup));

    const baseItem: TenderItem = {
      id: seed.id,
      tenderRef: seed.tenderRef,
      title: seed.title,
      titleEn: seed.titleEn,
      department: seed.department,
      departmentNameZh: DEPARTMENT_LABELS[seed.department].zh,
      category: seed.category,
      contractType: seed.contractType,
      noticeType: "current",
      status,
      publishDate,
      closingDate,
      estimatedValueHKD: hasOfficialValue ? seed.estimatedValueHKD! : null,
      valueBasis: hasOfficialValue
        ? "official"
        : hasDevbBand
        ? "devb_group_band"
        : "undisclosed",
      contractorGroup: seed.contractorGroup,
      location: seed.location,
      contactOfficer: seed.contactOfficer,
      sourceUrl: seed.sourceUrl,
      summary: seed.summary,
      keyScope: seed.keyScope,
      bookmarked: Boolean(seed.bookmarked),
      sourceMode: "fallback",
      updatedAt: nowIso,
    };

    return {
      ...baseItem,
      coordinates: resolveTenderCoordinates(baseItem),
    };
  });
}
