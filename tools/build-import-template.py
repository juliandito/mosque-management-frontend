#!/usr/bin/env python3
"""Builds public/excel/template-impor-keuangan.xlsx, the example workbook behind
"Unduh contoh template" in the Excel import dialog (migration doc §8).

The layout follows the rules of the Go importer
(mosque-management-backend/internal/service/transaction_import_parser.go):
sheet "Rincian", header row 2 (within the first five rows), columns TANGGAL, SOURCE,
KATEGORI, UANG MASUK, UANG KELUAR, KETERANGAN; rows without TANGGAL are skipped, so the
totals row and the category list beside the table are ignored on import.

CATEGORIES mirrors mosque-management-backend/internal/seeders/categories.go. Re-run after
categories change:  python3 tools/build-import-template.py   (needs openpyxl)
"""

from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

OUTPUT = Path(__file__).resolve().parent.parent / "public" / "excel" / "template-impor-keuangan.xlsx"

MAX_ROWS = 500  # importer limit per upload
FIRST_ROW = 3
LAST_ROW = FIRST_ROW + MAX_ROWS - 1

# (name, type) in display order; type: in = Pemasukan, out = Pengeluaran, both = Keduanya.
CATEGORIES = [
    ("Saldo Awal", "in"),
    ("Infaq Jumat", "in"),
    ("Donasi", "in"),
    ("Donatur Tetap", "in"),
    ("Infaq QRIS", "in"),
    ("Kotak Infaq", "in"),
    ("Pengeluaran Rutin", "out"),
    ("Kajian Ilmu", "out"),
    ("Sarana dan Prasarana", "out"),
    ("Operasional Masjid", "out"),
    ("Transfer", "both"),
    ("Setor Tunai", "both"),
    ("Tarik Tunai", "both"),
]
TYPE_LABEL = {"in": "Pemasukan", "out": "Pengeluaran", "both": "Keduanya (tidak dihitung)"}

EXAMPLES = [
    (date(2026, 11, 20), "BRI", "Donatur Tetap", 1_000_000, None, "Bapak X"),
    (date(2026, 11, 21), "CASH", "Operasional Masjid", None, 500_000, "Beli Kopi Ustadz"),
    (date(2026, 11, 21), "BRI", "Infaq QRIS", 200_000, None, "Infaq QRIS"),
    (date(2026, 11, 21), "CASH", "Kotak Infaq", 2_000_000, None, "Kotak Infaq Jumat"),
    (date(2026, 11, 22), "BRI", "Sarana dan Prasarana", None, 700_000, "Beli Kipas Angin"),
]

HEADERS = ["TANGGAL", "SOURCE", "KATEGORI", "UANG MASUK", "UANG KELUAR", "KETERANGAN"]
WIDTHS = {"A": 20, "B": 11, "C": 24, "D": 17, "E": 17, "F": 42, "G": 3, "H": 22, "I": 26}

DATE_FORMAT = "[$-421]d mmmm yyyy"  # Indonesian month names: 20 November 2026
MONEY_FORMAT = '_(* #,##0_);_(* (#,##0);_(* "-"??_);_(@_)'

NAVY = PatternFill("solid", fgColor="002060")
TOTAL_FILL = PatternFill("solid", fgColor="FFF2CC")
LIST_FILL = PatternFill("solid", fgColor="D9E1F2")
WHITE_BOLD = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
BOLD = Font(name="Calibri", size=11, bold=True)
BODY = Font(name="Calibri", size=11)
NOTE = Font(name="Calibri", size=10, italic=True, color="595959")
GRID = Side(style="thin", color="BFBFBF")
BOX = Border(left=GRID, right=GRID, top=GRID, bottom=GRID)
CENTER = Alignment(horizontal="center", vertical="center")
LEFT = Alignment(horizontal="left", vertical="center")


def build() -> Workbook:
    wb = Workbook()
    ws = wb.active
    ws.title = "Rincian"

    for column, width in WIDTHS.items():
        ws.column_dimensions[column].width = width
    ws.freeze_panes = f"A{FIRST_ROW}"

    # Row 1: note and live totals (no TANGGAL here, so the importer skips it).
    ws["A1"] = f"Isi mulai baris {FIRST_ROW}, maks. {MAX_ROWS} transaksi"
    ws["A1"].font = NOTE
    ws["C1"] = "TOTAL"
    ws["C1"].font = BOLD
    ws["C1"].alignment = Alignment(horizontal="right", vertical="center")
    for column in "DE":
        cell = ws[f"{column}1"]
        cell.value = f"=SUM({column}{FIRST_ROW}:{column}{LAST_ROW})"
        cell.number_format = MONEY_FORMAT
        cell.font = BOLD
        cell.fill = TOTAL_FILL
        cell.border = BOX

    # Row 2: headers.
    ws.row_dimensions[2].height = 22
    for index, header in enumerate(HEADERS, start=1):
        cell = ws.cell(row=2, column=index, value=header)
        cell.font = WHITE_BOLD
        cell.fill = NAVY
        cell.alignment = CENTER
        cell.border = BOX

    # Data rows: formats, borders and the examples.
    for row in range(FIRST_ROW, LAST_ROW + 1):
        for column in range(1, 7):
            cell = ws.cell(row=row, column=column)
            cell.font = BODY
            cell.border = BOX
            cell.alignment = CENTER if column <= 2 else LEFT
        ws.cell(row=row, column=1).number_format = DATE_FORMAT
        ws.cell(row=row, column=4).number_format = MONEY_FORMAT
        ws.cell(row=row, column=5).number_format = MONEY_FORMAT
    for offset, values in enumerate(EXAMPLES):
        for column, value in enumerate(values, start=1):
            if value is not None:
                ws.cell(row=FIRST_ROW + offset, column=column, value=value)

    # Category list beside the table (column H, "DAFTAR KATEGORI" is not an import column).
    ws["H2"], ws["I2"] = "DAFTAR KATEGORI", "JENIS"
    for ref in ("H2", "I2"):
        ws[ref].font = WHITE_BOLD
        ws[ref].fill = NAVY
        ws[ref].alignment = CENTER
        ws[ref].border = BOX
    for offset, (name, kind) in enumerate(CATEGORIES):
        row = FIRST_ROW + offset
        ws.cell(row=row, column=8, value=name)
        ws.cell(row=row, column=9, value=TYPE_LABEL[kind])
        for column in (8, 9):
            cell = ws.cell(row=row, column=column)
            cell.font = BODY
            cell.fill = LIST_FILL
            cell.border = BOX
    last_category_row = FIRST_ROW + len(CATEGORIES) - 1
    note_row = last_category_row + 2
    ws.cell(row=note_row, column=8, value="Pemasukan diisi di UANG MASUK,")
    ws.cell(row=note_row + 1, column=8, value="pengeluaran di UANG KELUAR (isi salah satu).")
    for row in (note_row, note_row + 1):
        ws.cell(row=row, column=8).font = NOTE

    # Input checks (Excel shows them while typing; the importer validates again).
    data = f"{FIRST_ROW}:{LAST_ROW}"
    source = DataValidation(
        type="list",
        formula1='"BRI,CASH"',
        allow_blank=True,
        showErrorMessage=True,
        errorTitle="SOURCE tidak valid",
        error="Pilih BRI atau CASH.",
    )
    source.add(f"B{data.replace(':', ':B')}")
    category = DataValidation(
        type="list",
        formula1=f"$H${FIRST_ROW}:$H${last_category_row}",
        allow_blank=True,
        showErrorMessage=True,
        errorStyle="warning",
        errorTitle="Kategori belum terdaftar",
        error="Pilih kategori dari DAFTAR KATEGORI. Kategori lain ditolak saat impor.",
    )
    category.add(f"C{data.replace(':', ':C')}")
    money = DataValidation(
        type="whole",
        operator="greaterThanOrEqual",
        formula1="0",
        allow_blank=True,
        showErrorMessage=True,
        errorTitle="Nominal tidak valid",
        error="Isi Rupiah bulat tanpa desimal, misalnya 150000.",
    )
    money.add(f"D{FIRST_ROW}:E{LAST_ROW}")
    when = DataValidation(
        type="date",
        operator="greaterThan",
        formula1="1",
        allow_blank=True,
        showErrorMessage=True,
        errorStyle="warning",
        errorTitle="Tanggal tidak dikenali",
        error="Isi tanggal, misalnya 20 November 2026 atau 2026-11-20.",
    )
    when.add(f"A{data.replace(':', ':A')}")
    for validation in (source, category, money, when):
        ws.add_data_validation(validation)

    ws.sheet_view.zoomScale = 100
    wb.properties.title = "Template Impor Keuangan"
    return wb


if __name__ == "__main__":
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    build().save(OUTPUT)
    print(f"wrote {OUTPUT}")
