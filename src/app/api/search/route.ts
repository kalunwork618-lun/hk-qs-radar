import { NextResponse } from "next/server";
import { getAllUpdates } from "@/lib/data";
import { getTenders } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const [updates, tenders] = await Promise.all([
    getAllUpdates(),
    Promise.resolve(getTenders()),
  ]);

  return NextResponse.json({
    updates: updates.map((u) => ({
      id: u.id,
      ref_no: u.ref_no,
      department: u.department,
      source_type: u.source_type,
      title: u.title,
      publish_date: u.publish_date,
      trades: u.trades,
      summary: u.qs_analysis.plain_summary,
    })),
    tenders: tenders.map((t) => ({
      id: t.id,
      tenderRef: t.tenderRef,
      department: t.department,
      departmentNameZh: t.departmentNameZh,
      title: t.title,
      location: t.location,
      contractType: t.contractType,
      contractorGroup: t.contractorGroup,
      noticeType: t.noticeType,
      status: t.status,
      forecastQuarter: t.forecastQuarter,
      costRangeCode: t.costRangeCode,
      estimatedValueHKD: t.estimatedValueHKD,
      valueBasis: t.valueBasis,
    })),
  });
}
