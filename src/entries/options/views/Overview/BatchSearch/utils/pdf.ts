import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { saveAs } from "file-saver";

import { formatSize } from "@/options/utils.ts";
import type { ISearchResultTorrent } from "@/shared/types.ts";

import { safePdfFilename } from "./filename.ts";

import fontUrl from "../assets/fonts/NotoSansSC-Regular.ttf?url";

interface PdfOptions {
  title: string;
  searchPlanKey: string;
  results: readonly ISearchResultTorrent[];
  generatedAt?: Date;
}

let fontRegistered = false;

async function registerChineseFont(doc: jsPDF): Promise<void> {
  const response = await fetch(fontUrl);

  if (!response.ok) {
    throw new Error(`无法加载 PDF 中文字体：${response.status} ${response.statusText}`);
  }

  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  let binary = "";
  const chunkSize = 0x8000;

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));

    binary += String.fromCharCode(...chunk);
  }

  const base64 = btoa(binary);

  doc.addFileToVFS("NotoSansSC-Regular.ttf", base64);

  doc.addFont("NotoSansSC-Regular.ttf", "NotoSansSC", "normal");

  fontRegistered = true;

  doc.setFont("NotoSansSC", "normal");
}

function getRawItem(item: any) {
  return item?.raw ?? item;
}

function getTitle(item: any): string {
  const raw = getRawItem(item);
  return String(raw?.title ?? "");
}

function getSubTitle(item: any): string {
  const raw = getRawItem(item);

  return String(raw?.subTitle ?? raw?.subtitle ?? raw?.sub_title ?? "");
}

function getCategory(item: any): string {
  const raw = getRawItem(item);

  return String(raw?.category?.name ?? raw?.category ?? "");
}

function getResultUrl(item: any): string | undefined {
  const raw = getRawItem(item);

  return raw?.detailUrl ?? raw?.detail_url ?? raw?.url ?? raw?.href ?? raw?.link;
}

/**
 * PDF export intentionally only includes:
 * site, title + subtitle, category, size, comments.
 *
 * The subtitle is rendered on the second line of the title cell.
 *
 * No seeders/leechers/completed/time columns.
 */
export async function generateSearchResultPdf(options: PdfOptions): Promise<Blob> {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  await registerChineseFont(doc);

  const generatedAt = options.generatedAt ?? new Date();

  doc.setFont("NotoSansSC", "normal");

  doc.setFontSize(18);
  doc.text("PT-Depiler", 14, 14);

  doc.setFontSize(16);
  doc.text(options.title, 14, 23);

  doc.setFontSize(9);
  doc.text(`搜索方案：${options.searchPlanKey}`, 14, 31);

  doc.text(`搜索时间：${generatedAt.toLocaleString("zh-CN")}`, 14, 36);

  doc.text(`结果数量：${options.results.length}`, 14, 41);

  const body = options.results.map((item: any) => {
    const title = getTitle(item);
    const subTitle = getSubTitle(item);

    const titleWithSubTitle = subTitle ? `${title}\n${subTitle}` : title;

    return [
      String(getRawItem(item)?.site ?? ""),
      titleWithSubTitle,
      getCategory(item),
      formatSize(getRawItem(item)?.size),
      String(getRawItem(item)?.comments ?? ""),
    ];
  });

  autoTable(doc, {
    startY: 47,

    head: [["站点", "标题", "分类", "大小", "评论"]],

    body,

    styles: {
      font: "NotoSansSC",
      fontStyle: "normal",
      fontSize: 8,
      cellPadding: 1.6,
      overflow: "linebreak",
      valign: "top",
    },

    headStyles: {
      font: "NotoSansSC",
      fontStyle: "normal",
      fillColor: [55, 71, 79],
      textColor: 255,
      valign: "middle",
    },

    columnStyles: {
      0: {
        cellWidth: 32,
      },

      1: {
        cellWidth: 155,
      },

      2: {
        cellWidth: 25,
      },

      3: {
        cellWidth: 26,
      },

      4: {
        cellWidth: 18,
      },
    },

    didDrawPage: ({ pageNumber }) => {
      doc.setFont("NotoSansSC", "normal");

      doc.setFontSize(8);

      const pageCount = doc.getNumberOfPages();

      doc.text(`PT-Depiler · 第 ${pageNumber} / ${pageCount} 页`, 14, 203);
    },

    didDrawCell: ({ row, column, cell }) => {
      if (column.index !== 1) {
        return;
      }

      const item = options.results[row.index] as any;

      const url = getResultUrl(item);

      if (!url) {
        return;
      }

      const pdfInternal = doc as any;

      if (typeof pdfInternal.link === "function") {
        pdfInternal.link(cell.x, cell.y, cell.width, cell.height, { url });
      }
    },
  });

  return doc.output("blob");
}

export async function downloadSearchResultPdf(options: PdfOptions): Promise<void> {
  const blob = await generateSearchResultPdf(options);

  saveAs(blob, safePdfFilename(options.title));
}
