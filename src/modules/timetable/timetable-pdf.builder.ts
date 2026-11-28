import PDFDocument from "pdfkit";
import type { School } from "../../entities/school.entity.js";

export interface DownloadTimetableFilters {
  format: "pdf" | "csv";
  layout: "weekly" | "list";
  classId?: number | null;
  division?: string | null;
  teacherId?: number | null;
  subjectId?: number | null;
  days?: string[];
  search?: string | null;
  includeBreak?: boolean;
  breakTitle?: string;
  breakStartTime?: string;
  breakEndTime?: string;
}

export interface TimetablePdfSlot {
  id?: string;
  classId?: string;
  className?: string;
  section?: string;
  subjectId?: string;
  subjectName?: string;
  teacherId?: string | null;
  teacherName?: string;
  dayOfWeek?: string;
  startTime?: string;
  endTime?: string;
  classroom?: string;
}

export interface TimetablePdfInput {
  slots: TimetablePdfSlot[];
  activeDays: string[];
  filters: DownloadTimetableFilters;
  school: School | null;
  filterSummary: string;
}

interface TimetablePdfGroup {
  title: string;
  slots: TimetablePdfSlot[];
}

interface PdfContext {
  doc: PDFKit.PDFDocument;
  input: TimetablePdfInput;
  startX: number;
  pageWidth: number;
  pageBottom: number;
  subtitle: string;
}

export const ORDERED_DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/**
 * Easy-to-edit visual theme and spacing constants for the Timetable PDF.
 */
const PDF_THEME = {
  marginX: 30,
  marginTop: 24,
  marginBottom: 6, // Keep low so footer text never triggers an accidental blank page
  footerReserve: 38,
  colors: {
    navy: "#0f172a",
    primary: "#1e40af",
    primaryDark: "#1e3a8a",
    accent: "#3b82f6",
    headerBadgeBg: "#1e3a8a",
    groupBanner: "#1e293b",
    groupBadgeBg: "#334155",
    filterBg: "#f8fafc",
    filterBorder: "#e2e8f0",
    filterText: "#334155",
    breakBg: "#fffbeb",
    breakBorder: "#fcd34d",
    breakText: "#92400e",
    timeColBg: "#f8fafc",
    rowEvenBg: "#ffffff",
    rowOddBg: "#f8fafc",
    cellBorder: "#e2e8f0",
    tableOuterBorder: "#cbd5e1",
    textDark: "#0f172a",
    textBody: "#1e293b",
    textMuted: "#475569",
    textSubtle: "#64748b",
    textEmpty: "#cbd5e1",
    white: "#ffffff",
  },
};

/* ============================================================================
 * 1. HEADER SECTION
 * ========================================================================== */
function renderHeader(ctx: PdfContext): number {
  const { doc, input, startX, pageWidth, subtitle } = ctx;
  const headerY = 24;
  const headerH = 56;

  // Rounded dark-blue hero card with left accent bar
  doc.roundedRect(startX, headerY, pageWidth, headerH, 6).fill(PDF_THEME.colors.primary);
  doc.roundedRect(startX, headerY, 6, headerH, 3).fill(PDF_THEME.colors.accent);

  // Left: School Name & Subtitle
  doc
    .fillColor(PDF_THEME.colors.white)
    .font("Helvetica-Bold")
    .fontSize(15.5)
    .text((input.school?.name || "SCHOOL MANAGEMENT SYSTEM").toUpperCase(), startX + 18, headerY + 11, {
      width: pageWidth - 240,
      ellipsis: true,
    });

  const subParts = [subtitle];
  if (input.school?.board) {
    subParts.push(input.school.board.toUpperCase());
  }
  doc
    .fillColor("#dbeafe")
    .font("Helvetica")
    .fontSize(8.8)
    .text(subParts.join("  •  "), startX + 18, headerY + 33, {
      width: pageWidth - 240,
      ellipsis: true,
    });

  // Right: Vertically centered Academic Year pill
  const badgeW = 186;
  const badgeH = 26;
  const badgeX = startX + pageWidth - badgeW - 14;
  const badgeY = headerY + Math.floor((headerH - badgeH) / 2);

  doc
    .roundedRect(badgeX, badgeY, badgeW, badgeH, 5)
    .fill(PDF_THEME.colors.headerBadgeBg);

  doc
    .fillColor(PDF_THEME.colors.white)
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text(
      input.school?.academic_year ? `ACADEMIC YEAR: ${input.school.academic_year}` : "ACADEMIC TIMETABLE",
      badgeX + 8,
      badgeY + 9,
      { width: badgeW - 16, align: "center" }
    );

  return headerY + headerH + 6;
}

/* ============================================================================
 * 2. FILTER BAR SECTION
 * ========================================================================== */
function renderFilterBar(ctx: PdfContext, y: number): number {
  const { doc, input, startX, pageWidth } = ctx;
  const barH = 22;

  doc
    .roundedRect(startX, y, pageWidth, barH, 4)
    .fillAndStroke(PDF_THEME.colors.filterBg, PDF_THEME.colors.filterBorder);

  // Small blue accent dot/pill on the left
  // doc.roundedRect(startX + 6, y + 5, 48, 12, 3).fill("#dbeafe");
  // doc
  //   .fillColor(PDF_THEME.colors.primary)
  //   .font("Helvetica-Bold")
  //   .fontSize(6.8)
  //   .text("FILTERS", startX + 6, y + 8, { width: 48, align: "center" });

  doc
    .fillColor(PDF_THEME.colors.filterText)
    .font("Helvetica-Bold")
    .fontSize(7.8)
    .text(input.filterSummary, startX + 6, y + 8, {
      width: pageWidth - 72,
      ellipsis: true,
    });

  return y + barH + 10;
}

/**
 * Renders both Header + Filter bar at the top of a page and returns body start Y.
 */
function renderPageTop(ctx: PdfContext): number {
  const afterHeaderY = renderHeader(ctx);
  return afterHeaderY;
  // const afterHeaderY = renderHeader(ctx);
  // return renderFilterBar(ctx, afterHeaderY);
}

/* ============================================================================
 * 3. FOOTER SECTION
 * ========================================================================== */
function renderFooterOnAllPages(ctx: PdfContext): void {
  const { doc, input, startX, pageWidth } = ctx;
  const range = doc.bufferedPageRange();

  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const footerY = doc.page.height - 24;

    doc
      .moveTo(startX, footerY - 5)
      .lineTo(startX + pageWidth, footerY - 5)
      .lineWidth(0.6)
      .strokeColor(PDF_THEME.colors.filterBorder)
      .stroke();

    doc
      .fillColor(PDF_THEME.colors.textSubtle)
      .font("Helvetica")
      .fontSize(7.5)
      .text(
        `${input.school?.name || "School Management System"}  •  Official Academic Timetable`,
        startX,
        footerY,
        { width: pageWidth, align: "left", lineBreak: false }
      );
  }
}

/* ============================================================================
 * 4. MAIN BODY SECTION (Weekly Grid & List Table)
 * ========================================================================== */
function groupSlotsForPdf(slots: TimetablePdfSlot[], isTeacherFocused: boolean): TimetablePdfGroup[] {
  const groupsMap = new Map<string, TimetablePdfGroup>();

  for (const slot of slots) {
    const key = isTeacherFocused
      ? `teacher-${slot.teacherId || "unassigned"}`
      : `class-${slot.classId || slot.className}`;
    const title = isTeacherFocused
      ? `Teacher: ${slot.teacherName || "Unassigned"}`
      : `Class: ${(slot.className || "").replace(/-$/, "")}`;

    if (!groupsMap.has(key)) {
      groupsMap.set(key, { title, slots: [] });
    }
    groupsMap.get(key)!.slots.push(slot);
  }

  return Array.from(groupsMap.values()).sort((a, b) =>
    a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" })
  );
}

function renderEmptyBody(ctx: PdfContext, y: number): void {
  const { doc, startX, pageWidth } = ctx;
  doc
    .roundedRect(startX, y, pageWidth, 68, 6)
    .fillAndStroke(PDF_THEME.colors.rowOddBg, PDF_THEME.colors.tableOuterBorder);
  doc
    .fillColor(PDF_THEME.colors.textMuted)
    .font("Helvetica-Bold")
    .fontSize(11)
    .text("No timetable slots found matching the selected filters.", startX, y + 26, {
      width: pageWidth,
      align: "center",
    });
}

function renderGroupBanner(ctx: PdfContext, y: number, title: string): number {
  const { doc, startX, pageWidth } = ctx;
  const bannerH = 24;

  doc.roundedRect(startX, y, pageWidth, bannerH, 4).fill(PDF_THEME.colors.groupBanner);
  doc.rect(startX, y, 4, bannerH).fill(PDF_THEME.colors.accent);

  doc
    .fillColor(PDF_THEME.colors.white)
    .font("Helvetica-Bold")
    .fontSize(10)
    .text(title, startX + 12, y + 7, { width: pageWidth - 24, ellipsis: true });

  return y + bannerH + 4;
}

function renderWeeklyGridBody(ctx: PdfContext, startY: number): void {
  const { doc, input, startX, pageWidth, pageBottom } = ctx;
  const { slots, activeDays, filters } = input;

  const isTeacherFocused = Boolean(filters.teacherId && !filters.classId);
  const groups = groupSlotsForPdf(slots, isTeacherFocused);

  const timeColW = 96;
  const dayColW = (pageWidth - timeColW) / activeDays.length;
  const headerRowH = 24;
  const basePeriodRowH = 40;
  const baseBreakRowH = 22;

  let y = startY;

  groups.forEach((group, groupIndex) => {
    // Strictly one class (or teacher) per page
    if (groupIndex > 0) {
      doc.addPage();
      y = renderPageTop(ctx);
    }

    const timeSet = new Set<string>();
    for (const s of group.slots) {
      timeSet.add(`${(s.startTime || "").substring(0, 5)} - ${(s.endTime || "").substring(0, 5)}`);
    }
    const breakKey =
      filters.includeBreak && filters.breakStartTime && filters.breakEndTime
        ? `${filters.breakStartTime.substring(0, 5)} - ${filters.breakEndTime.substring(0, 5)}`
        : null;
    if (breakKey) {
      timeSet.add(breakKey);
    }

    const timeRows = Array.from(timeSet).sort();

    // Auto-scale row heights so the entire class timetable fits cleanly on a single page
    const availableRowsHeight = Math.max(120, pageBottom - y - 28 - headerRowH - 6);
    const breakCount = breakKey && timeRows.includes(breakKey) ? 1 : 0;
    const periodCount = Math.max(1, timeRows.length - breakCount);
    const breakRowH = breakCount
      ? Math.min(baseBreakRowH, Math.max(16, Math.floor(availableRowsHeight / (periodCount + 1))))
      : 0;
    const periodRowH = Math.min(
      basePeriodRowH,
      Math.max(24, Math.floor((availableRowsHeight - breakCount * breakRowH) / periodCount))
    );

    const drawGridTableHeader = () => {
      y = renderGroupBanner(ctx, y, group.title);

      doc
        .rect(startX, y, timeColW, headerRowH)
        .fillAndStroke(PDF_THEME.colors.primary, PDF_THEME.colors.primaryDark);
      doc
        .fillColor(PDF_THEME.colors.white)
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("TIME / PERIOD", startX + 4, y + 8, { width: timeColW - 8, align: "center" });

      activeDays.forEach((day, idx) => {
        const x = startX + timeColW + idx * dayColW;
        doc
          .rect(x, y, dayColW, headerRowH)
          .fillAndStroke(PDF_THEME.colors.primary, PDF_THEME.colors.primaryDark);
        doc
          .fillColor(PDF_THEME.colors.white)
          .font("Helvetica-Bold")
          .fontSize(8.2)
          .text(day.toUpperCase(), x + 4, y + 8, { width: dayColW - 8, align: "center" });
      });
      y += headerRowH;
    };

    drawGridTableHeader();

    let periodNumber = 0;

    timeRows.forEach((timeStr, rIdx) => {
      const isBreak = Boolean(breakKey && timeStr === breakKey);
      const rowH = isBreak ? breakRowH : periodRowH;

      if (y + rowH > pageBottom) {
        doc.addPage();
        y = renderPageTop(ctx);
        drawGridTableHeader();
      }

      if (isBreak) {
        doc
          .rect(startX, y, timeColW, rowH)
          .fillAndStroke(PDF_THEME.colors.breakBg, PDF_THEME.colors.breakBorder);
        doc
          .fillColor(PDF_THEME.colors.breakText)
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .text(timeStr, startX + 4, y + Math.max(4, Math.floor((rowH - 8) / 2)), {
            width: timeColW - 8,
            align: "center",
          });

        doc
          .rect(startX + timeColW, y, pageWidth - timeColW, rowH)
          .fillAndStroke(PDF_THEME.colors.breakBg, PDF_THEME.colors.breakBorder);
        doc
          .fillColor(PDF_THEME.colors.breakText)
          .font("Helvetica-Bold")
          .fontSize(8)
          .text(
            (filters.breakTitle || "Lunch Break").toUpperCase(),
            startX + timeColW + 6,
            y + Math.max(4, Math.floor((rowH - 8) / 2)),
            {
              width: pageWidth - timeColW - 12,
              align: "center",
            }
          );
        y += rowH;
        return;
      }

      periodNumber += 1;
      const [slotStart] = timeStr.split(" - ");
      const bg = rIdx % 2 === 0 ? PDF_THEME.colors.rowEvenBg : PDF_THEME.colors.rowOddBg;

      // Time & Period label column
      doc
        .rect(startX, y, timeColW, rowH)
        .fillAndStroke("#f1f5f9", PDF_THEME.colors.tableOuterBorder);

      if (rowH >= 30) {
        const timeTopPad = Math.max(4, Math.floor((rowH - 20) / 2));
        doc
          .fillColor(PDF_THEME.colors.primary)
          .font("Helvetica-Bold")
          .fontSize(7)
          .text(`PERIOD ${periodNumber}`, startX + 4, y + timeTopPad, {
            width: timeColW - 8,
            align: "center",
          });
        doc
          .fillColor(PDF_THEME.colors.textBody)
          .font("Helvetica-Bold")
          .fontSize(7.8)
          .text(timeStr, startX + 4, y + timeTopPad + 10, {
            width: timeColW - 8,
            align: "center",
          });
      } else {
        doc
          .fillColor(PDF_THEME.colors.textBody)
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .text(timeStr, startX + 4, y + Math.max(6, Math.floor((rowH - 8) / 2)), {
            width: timeColW - 8,
            align: "center",
          });
      }

      activeDays.forEach((day, dIdx) => {
        const x = startX + timeColW + dIdx * dayColW;
        const matches = group.slots.filter(
          (s) =>
            (s.dayOfWeek || "").toLowerCase() === day &&
            (s.startTime || "").substring(0, 5) === slotStart
        );

        doc.rect(x, y, dayColW, rowH).fillAndStroke(bg, PDF_THEME.colors.cellBorder);

        if (matches.length === 0) {
          doc
            .fillColor(PDF_THEME.colors.textEmpty)
            .font("Helvetica")
            .fontSize(8)
            .text("—", x + 4, y + Math.max(6, Math.floor((rowH - 8) / 2)), {
              width: dayColW - 8,
              align: "center",
            });
          return;
        }

        const cellSlot = matches[0];
        const extraCount = matches.length > 1 ? ` (+${matches.length - 1})` : "";
        const line1 = `${cellSlot.subjectName || ""}${extraCount}`;
        const line2 = isTeacherFocused
          ? (cellSlot.className || "").replace(/-$/, "")
          : cellSlot.teacherName || "Unassigned";

        // Vertically and horizontally center Subject + Teacher inside the cell
        const subjectFontSize = rowH >= 32 ? 8.5 : 8;
        const teacherFontSize = rowH >= 32 ? 7.5 : 7;
        const contentHeight = 22;
        const topPad = Math.max(3, Math.floor((rowH - contentHeight) / 2));

        doc
          .fillColor(PDF_THEME.colors.textDark)
          .font("Helvetica-Bold")
          .fontSize(subjectFontSize)
          .text(line1, x + 5, y + topPad, {
            width: dayColW - 10,
            align: "center",
            ellipsis: true,
            height: 12,
          });
        doc
          .fillColor(PDF_THEME.colors.textMuted)
          .font("Helvetica")
          .fontSize(teacherFontSize)
          .text(line2, x + 5, y + topPad + 12, {
            width: dayColW - 10,
            align: "center",
            ellipsis: true,
            height: 10,
          });
      });

      y += rowH;
    });
  });
}

function renderListTableBody(ctx: PdfContext, startY: number): void {
  const { doc, input, startX, pageWidth, pageBottom } = ctx;
  const { slots, filters } = input;

  const isTeacherFocused = Boolean(filters.teacherId && !filters.classId);
  const groups = groupSlotsForPdf(slots, isTeacherFocused);

  const cols = [
    { label: "DAY", width: 95, align: "center" as const },
    { label: "TIME", width: 105, align: "center" as const },
    { label: "CLASS & DIV", width: 120, align: "center" as const },
    { label: "SUBJECT", width: 225, align: "center" as const },
    { label: "TEACHER", width: pageWidth - (95 + 105 + 120 + 225), align: "center" as const },
  ];
  const headerH = 24;
  const rowH = 22;

  let y = startY;

  groups.forEach((group, groupIndex) => {
    // Strictly one class (or teacher) per page
    if (groupIndex > 0) {
      doc.addPage();
      y = renderPageTop(ctx);
    }

    const drawListHeader = () => {
      y = renderGroupBanner(ctx, y, group.title);

      let x = startX;
      cols.forEach((col) => {
        doc
          .rect(x, y, col.width, headerH)
          .fillAndStroke(PDF_THEME.colors.primary, PDF_THEME.colors.primaryDark);
        doc
          .fillColor(PDF_THEME.colors.white)
          .font("Helvetica-Bold")
          .fontSize(8.2)
          .text(col.label, x + 6, y + 8, { width: col.width - 12, align: col.align });
        x += col.width;
      });
      y += headerH;
    };

    drawListHeader();

    group.slots.forEach((slot, idx) => {
      if (y + rowH > pageBottom) {
        doc.addPage();
        y = renderPageTop(ctx);
        drawListHeader();
      }

      const bg = idx % 2 === 0 ? PDF_THEME.colors.rowEvenBg : PDF_THEME.colors.rowOddBg;
      const timeStr = `${(slot.startTime || "").substring(0, 5)} - ${(slot.endTime || "").substring(0, 5)}`;
      const values = [
        (slot.dayOfWeek || "").toUpperCase(),
        timeStr,
        (slot.className || "").replace(/-$/, ""),
        slot.subjectName || "",
        slot.teacherName || "Unassigned",
      ];

      let x = startX;
      cols.forEach((col, cIdx) => {
        doc.rect(x, y, col.width, rowH).fillAndStroke(bg, PDF_THEME.colors.cellBorder);
        doc
          .fillColor(cIdx === 3 ? PDF_THEME.colors.primaryDark : PDF_THEME.colors.textDark)
          .font(cIdx === 0 || cIdx === 3 ? "Helvetica-Bold" : "Helvetica")
          .fontSize(8)
          .text(values[cIdx], x + 6, y + 7, {
            width: col.width - 12,
            align: col.align,
            ellipsis: true,
          });
        x += col.width;
      });

      y += rowH;
    });

    if (filters.includeBreak && filters.breakStartTime && filters.breakEndTime) {
      if (y + rowH > pageBottom) {
        doc.addPage();
        y = renderPageTop(ctx);
      }
      doc
        .rect(startX, y, pageWidth, rowH)
        .fillAndStroke(PDF_THEME.colors.breakBg, PDF_THEME.colors.breakBorder);
      doc
        .fillColor(PDF_THEME.colors.breakText)
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(
          `DAILY RECESS BREAK: ${filters.breakStartTime.substring(0, 5)} - ${filters.breakEndTime.substring(0, 5)}  (${filters.breakTitle || "Lunch Break"})`,
          startX + 8,
          y + 7,
          { width: pageWidth - 16, align: "center" }
        );
      y += rowH;
    }
  });
}

/* ============================================================================
 * 5. PUBLIC ENTRY POINT
 * ========================================================================== */
export function buildTimetablePdf(input: TimetablePdfInput): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      bufferPages: true,
      margins: {
        top: PDF_THEME.marginTop,
        left: PDF_THEME.marginX,
        right: PDF_THEME.marginX,
        bottom: PDF_THEME.marginBottom,
      },
    });
    const buffers: Buffer[] = [];

    doc.on("data", (chunk) => buffers.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(buffers)));
    doc.on("error", (err) => reject(err));

    const ctx: PdfContext = {
      doc,
      input,
      startX: PDF_THEME.marginX,
      pageWidth: doc.page.width - PDF_THEME.marginX * 2,
      pageBottom: doc.page.height - PDF_THEME.footerReserve,
      subtitle:
        input.filters.layout === "list" ? "DETAILED SCHEDULE LIST" : "TIMETABLE",
    };

    const bodyStartY = renderPageTop(ctx);

    if (input.slots.length === 0) {
      renderEmptyBody(ctx, bodyStartY);
    } else if (input.filters.layout === "list") {
      renderListTableBody(ctx, bodyStartY);
    } else {
      renderWeeklyGridBody(ctx, bodyStartY);
    }

    renderFooterOnAllPages(ctx);
    doc.end();
  });
}
