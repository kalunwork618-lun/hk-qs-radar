import { detectDevbContractorGroup } from "@/lib/format";
import { resolveTenderCoordinates } from "@/lib/hk-geo";
import {
  ContractType,
  DEPARTMENT_LABELS,
  DepartmentCode,
  DevbCostRangeCode,
  TenderCategory,
  TenderItem,
} from "@/types/radar";

interface BaselineForecastSeed {
  id: string;
  tenderRef: string;
  pwpItemNo?: string;
  title: string;
  titleEn: string;
  department: DepartmentCode;
  category: TenderCategory;
  contractType: ContractType;
  forecastQuarter: string;
  closingIso: string;
  costRangeCode?: DevbCostRangeCode;
  contractorGroup: string;
  location: string;
  contactOfficer: string;
  sourceUrl: string;
  summary: string;
  keyScope: string[];
}

const ARCHSD_FC_PDF =
  "https://www.archsd.gov.hk/media/tenders-notices/Q4-2026_to_Q3-2027_en_tc.pdf";
const CEDD_FC_PDF =
  "https://www.cedd.gov.hk/filemanager/eng/content_286/Forecast%20of%20Invitation%20to%20Tender_202610_r2.pdf";
const DSD_FC_PDF =
  "https://www.dsd.gov.hk/uploads/page/TenderNotices/AllProjects/Forecast%20of%20Tenders/Forecast%20of%20Tenders%20for%20WDs%20(DSD)_Q42026%20to%20Q32027_r1_TC.pdf";
const HYD_FC_PDF =
  "https://www.hyd.gov.hk/tc/tender_notices/contracts/forecast_of_invitation/doc/HyD.pdf";
const WSD_FC_PDF =
  "https://www.wsd.gov.hk/filemanager/tc/content_1919/Forecast_of_Invitation_to_Tender_2026Q4_to_2027Q3_WSD_Eng_T_Chin.pdf";

const BASELINE_FORECAST_SEEDS: BaselineForecastSeed[] = [
  {
    id: "forecast-archsd-ssr504",
    tenderRef: "SS R504",
    pwpItemNo: "22GB",
    title: "設計及建造沙頭角口岸與相關工程",
    titleEn: "Design and Construction of Sha Tau Kok Control Point and Associated Works (NEC ECC HK Edition Option C, BIM)",
    department: "ArchSD",
    category: "Building",
    contractType: "Design & Build",
    forecastQuarter: "2026 Q4",
    closingIso: "2026-12-31T12:00:00+08:00",
    costRangeCode: "M5",
    contractorGroup: "Group C (D&B) — Buildings",
    location: "新界北區 · 沙頭角口岸",
    contactOfficer: "Ms. Sarah NG 吳嘉玲女士 (Tel: 2867 5723)",
    sourceUrl: ARCHSD_FC_PDF,
    summary: "發展局／建築署 2026 Q4–2027 Q3 招標預報：採用 NEC4 ECC Option C 及 BIM 設計及建造沙頭角口岸設施。",
    keyScope: ["工務計劃編號 22GB · 設計及建造 (D&B)", "DEVB 估計造價級別 M5（> HK$400M）"],
  },
  {
    id: "forecast-archsd-tcs971",
    tenderRef: "TC S971",
    pwpItemNo: "-",
    title: "為建築署負責的政府及資助物業的小型工程進行設計及施工定期合約 [香港島、大嶼山及離島(南)]",
    titleEn: "Term Contract for Design and Construction of Minor Works to Government & Subvented Properties [HK Island, Lantau & Outlying Islands (South)]",
    department: "ArchSD",
    category: "Term Contract",
    contractType: "NEC4 TSC",
    forecastQuarter: "2027 Q1",
    closingIso: "2027-03-31T12:00:00+08:00",
    costRangeCode: "M5",
    contractorGroup: "Group C (D&B) — Buildings",
    location: "香港島、大嶼山及離島（南）",
    contactOfficer: "Ms. Elsa CHING 程嘉慧女士 (Tel: 2773 2425)",
    sourceUrl: ARCHSD_FC_PDF,
    summary: "建築署 2027 Q1 預報定期合約（NEC4 TSC Option A），涵蓋港島及離島政府與資助物業小型工程。",
    keyScope: ["NEC4 定期服務合約 Option A", "DEVB 估計造價級別 M5（> HK$400M）"],
  },
  {
    id: "forecast-cedd-yl202405",
    tenderRef: "YL/2024/05",
    pwpItemNo: "7906CL",
    title: "元朗南新發展區第二期發展 — 合約七 — 天水圍西交匯處重建工程",
    titleEn: "Yuen Long South New Development Area Second Phase Development — Contract 7 — Reconstruction of Tin Shui Wai West Interchange (NEC ECC Option C, BIM)",
    department: "CEDD",
    category: "Civil",
    contractType: "NEC4 ECC",
    forecastQuarter: "2027 Q1",
    closingIso: "2027-03-31T12:00:00+08:00",
    costRangeCode: "M5",
    contractorGroup: "Group C — Roads & Drainage",
    location: "元朗南／天水圍西交匯處",
    contactOfficer: "土木工程拓展署招標預報組",
    sourceUrl: CEDD_FC_PDF,
    summary: "土木工程拓展署重點北部都會區預報項目（PWP 7906CL），重建天水圍西交匯處以配合元朗南二期發展。",
    keyScope: ["工務計劃編號 7906CL · NEC ECC Option C (BIM)", "DEVB 估計造價級別 M5（> HK$400M）"],
  },
  {
    id: "forecast-cedd-ge202601",
    tenderRef: "GE/2026/01",
    pwpItemNo: "5001BX",
    title: "長遠防治山泥傾瀉計劃，香港島，新界東及新界西，1期，合約 2",
    titleEn: "Landslip Prevention and Mitigation Programme, HK Island, NT East and NT West, Phase 1, Contract 2 (NEC TSC Opt A, BIM)",
    department: "CEDD",
    category: "Slope & Geotech",
    contractType: "NEC4 TSC",
    forecastQuarter: "2026 Q4",
    closingIso: "2026-12-31T12:00:00+08:00",
    costRangeCode: "M2",
    contractorGroup: "Specialist — Landslip Preventive / Remedial Works (LANP)",
    location: "香港島、新界東及新界西",
    contactOfficer: "Mr. Anthony C P CHAN 陳致鵬先生 (Tel: 2762 5469)",
    sourceUrl: CEDD_FC_PDF,
    summary: "土力工程處長遠防治山泥傾瀉計劃預報合約，屬斜坡／擋土牆專門承造商名冊 (LANP)。",
    keyScope: ["工務計劃編號 5001BX · NEC TSC Option A (BIM)", "DEVB 估計造價級別 M2（HK$100M – $200M）"],
  },
  {
    id: "forecast-dsd-dc202603",
    tenderRef: "DC/2026/03",
    pwpItemNo: "4429DS",
    title: "設計、建造、及操作元朗南淨水設施",
    titleEn: "Design, Build and Operate Yuen Long South Effluent Polishing Plant (NEC4 DBOC, BIM)",
    department: "DSD",
    category: "Civil",
    contractType: "Design & Build",
    forecastQuarter: "2026 Q4",
    closingIso: "2026-12-31T12:00:00+08:00",
    costRangeCode: "M5",
    contractorGroup: "Specialist / Prequalified Tenderers (DBO / PQ)",
    location: "元朗南",
    contactOfficer: "Mr. Ricky W. K. LAU 劉偉傑先生 (Tel: 3965 8644)",
    sourceUrl: DSD_FC_PDF,
    summary: "渠務署重點 DBO 預報項目（NEC4 DBOC，建築信息模擬 BIM），限投標資格預審合格承建商參與。",
    keyScope: ["工務計劃編號 4429DS · NEC4 DBOC", "DEVB 估計造價級別 M5（> HK$400M）"],
  },
  {
    id: "forecast-dsd-dc202605",
    tenderRef: "DC/2026/05",
    pwpItemNo: "4445DS",
    title: "搬遷沙田污水處理廠往岩洞 – 上游污水收集系統工程 – 餘下工程",
    titleEn: "Relocation of Sha Tin Sewage Treatment Works to Caverns – Upstream Sewerage Works – Remaining Works (NEC ECC Option C, BIM)",
    department: "DSD",
    category: "Civil",
    contractType: "NEC4 ECC",
    forecastQuarter: "2026 Q4",
    closingIso: "2026-12-31T12:00:00+08:00",
    costRangeCode: "M4",
    contractorGroup: "Group B & C — Roads & Drainage",
    location: "沙田區",
    contactOfficer: "Mr. Bernard S. Y. LAU 劉小勇先生 (Tel: 3965 8541)",
    sourceUrl: DSD_FC_PDF,
    summary: "搬遷沙田污水處理廠往岩洞計劃之上游污水收集系統餘下土木工程，准許最低投標組別為道路及渠務乙組。",
    keyScope: ["工務計劃編號 4445DS · NEC ECC Option C (BIM)", "DEVB 估計造價級別 M4（HK$300M – $400M）"],
  },
  {
    id: "forecast-hyd-6895th",
    tenderRef: "HY-NORTH-01",
    pwpItemNo: "6895TH",
    title: "北都公路（新田段）— 中段（設計及建造）",
    titleEn: "Northern Metropolis Highway (San Tin Section) – Central Section (D&B)",
    department: "HyD",
    category: "Civil",
    contractType: "Design & Build",
    forecastQuarter: "2027 Q3",
    closingIso: "2027-09-30T12:00:00+08:00",
    costRangeCode: "M5",
    contractorGroup: "Group C (D&B) — Roads & Drainage",
    location: "元朗 · 新田（北部都會區）",
    contactOfficer: "路政署主要工程管理處",
    sourceUrl: HYD_FC_PDF,
    summary: "路政署北部都會區北都公路（新田段）中段大型道路基建預報工程，擬採用設計及建造 (D&B) 合約模式。",
    keyScope: ["工務計劃編號 6895TH (PART) · 設計及建造 (D&B)", "DEVB 估計造價級別 M5（> HK$400M）"],
  },
  {
    id: "forecast-hyd-04hy2026",
    tenderRef: "04/HY/2026",
    pwpItemNo: "6100TX/MV",
    title: "路政署定期合約 (大埔及北區道路 (快速公路及高速道路除外) 之管理及維修 2027-2032)",
    titleEn: "Highways Department Term Contract (Management and Maintenance of Roads in Tai Po and North Districts 2027–2032)",
    department: "HyD",
    category: "Term Contract",
    contractType: "NEC4 TSC",
    forecastQuarter: "2026 Q4",
    closingIso: "2026-12-31T12:00:00+08:00",
    costRangeCode: "M5",
    contractorGroup: "Group C — Roads & Drainage",
    location: "大埔區及北區",
    contactOfficer: "Mr. SUN Chung-leung 孫忠良先生 (Tel: 2762 3569)",
    sourceUrl: HYD_FC_PDF,
    summary: "路政署 5 年期道路管理及維修定期合約預報，涵蓋大埔及北區非快速公路主幹道路網。",
    keyScope: ["工務計劃編號 6100TX/MV · 定期維修合約", "DEVB 估計造價級別 M5（> HK$400M）"],
  },
  {
    id: "forecast-wsd-9376wf",
    tenderRef: "WSD-TW-9376",
    pwpItemNo: "9376WF-1",
    title: "荃灣濾水廠原地重置工程",
    titleEn: "In-situ Reprovisioning of Tsuen Wan Water Treatment Works (NEC4 ECC HK Edition Option C, BIM)",
    department: "WSD",
    category: "Waterworks",
    contractType: "NEC4 ECC",
    forecastQuarter: "2027 Q1",
    closingIso: "2027-03-31T12:00:00+08:00",
    costRangeCode: "M5",
    contractorGroup: "Group C — Waterworks",
    location: "荃灣區",
    contactOfficer: "Mr. WONG Siu Kwong 黃紹光先生 (Tel: 2634 3572)",
    sourceUrl: WSD_FC_PDF,
    summary: "水務署 2027 Q1 旗艦級水務工程預報，採用 NEC4 ECC Option C（目標合約）及 BIM 原地重置荃灣濾水廠。",
    keyScope: ["工務計劃編號 9376WF-1 · NEC4 ECC Option C (BIM)", "DEVB 估計造價級別 M5（> HK$400M）"],
  },
  {
    id: "forecast-ha-nw-202612",
    tenderRef: "HA-NW-2026/12",
    title: "2026年12月至2027年5月共六個月的建築（新工程）合約招標預報",
    titleEn: "HA 6-Month Building (New Works) Tender Programme (Dec 2026 – May 2027)",
    department: "HA",
    category: "Building",
    contractType: "GCC Lump Sum",
    forecastQuarter: "2026/12 – 2027/05",
    closingIso: "2027-05-31T12:00:00+08:00",
    contractorGroup: "HA List — Building (New Works)",
    location: "全港房委會公營房屋發展地盤",
    contactOfficer: "房屋署發展及建築處採購及工料測量組",
    sourceUrl: "https://www.housingauthority.gov.hk/tc/common/pdf/business-partnerships/tenders/BP_Tender_Notice_13_Nov_2026_02.pdf",
    summary: "香港房屋委員會發佈的六個月期建築（新工程）預報公告，供房委會建築名冊合資格承建商預先籌備標書及表達意向。",
    keyScope: ["預審資格通知書將另行按個別合約發出", "實際合約期與施工範圍以正式招標文件為準"],
  },
];

export function buildBaselineForecasts(referenceDate = new Date()): TenderItem[] {
  const nowIso = referenceDate.toISOString();
  const pubYmd = referenceDate.toISOString().slice(0, 10);

  return BASELINE_FORECAST_SEEDS.map((seed) => {
    const item: TenderItem = {
      id: seed.id,
      tenderRef: seed.tenderRef,
      title: seed.title,
      titleEn: seed.titleEn,
      department: seed.department,
      departmentNameZh: DEPARTMENT_LABELS[seed.department].zh,
      category: seed.category,
      contractType: seed.contractType,
      noticeType: "forecast",
      status: "Forecast",
      publishDate: pubYmd,
      closingDate: seed.closingIso,
      forecastQuarter: seed.forecastQuarter,
      pwpItemNo: seed.pwpItemNo,
      costRangeCode: seed.costRangeCode,
      estimatedValueHKD: null,
      valueBasis: seed.costRangeCode
        ? "devb_cost_range"
        : detectDevbContractorGroup(seed.contractorGroup)
        ? "devb_group_band"
        : "undisclosed",
      contractorGroup: seed.contractorGroup,
      location: seed.location,
      contactOfficer: seed.contactOfficer,
      sourceUrl: seed.sourceUrl,
      summary: seed.summary,
      keyScope: seed.keyScope,
      bookmarked: false,
      sourceMode: "fallback",
      updatedAt: nowIso,
    };

    return {
      ...item,
      coordinates: resolveTenderCoordinates(item),
    };
  });
}
