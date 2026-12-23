import csv
from io import BytesIO, StringIO

from openpyxl import Workbook
from openpyxl.utils import get_column_letter

CSV_HEADERS = [
    "Business Name",
    "URL",
    "Category",
    "Business Score",
    "Interest Level",
    "Followers",
    "Target Audience",
    "Services",
    "Content Themes",
    "Keywords",
    "Analyzed At",
]

EXCEL_HEADERS = CSV_HEADERS[:-1] + ["AI Insight", "Recommendations", "Analyzed At"]


def _safe_cell(value):
    if isinstance(value, str) and value and value[0] in ("=", "+", "-", "@"):
        return "'" + value
    return value


def _analysis_to_row(analysis: dict, include_ai_details: bool = False) -> list:
    base = [
        _safe_cell(analysis.get("business_name", "N/A")),
        _safe_cell(analysis.get("url", "N/A")),
        _safe_cell(analysis.get("category", "N/A")),
        analysis.get("business_score", 0),
        _safe_cell(analysis.get("interest_level", "N/A")),
        _safe_cell(analysis.get("followers_count", "N/A")),
        _safe_cell(analysis.get("target_audience", "N/A")),
        _safe_cell(", ".join(tag.get("name", "") for tag in analysis.get("service_tags", []))),
        _safe_cell(", ".join(analysis.get("content_themes", []))),
        _safe_cell(", ".join(analysis.get("keywords", []))),
    ]
    if include_ai_details:
        base.append(_safe_cell(analysis.get("ai_insight", "N/A")))
        base.append(_safe_cell(" | ".join(analysis.get("recommendations", []))))
    base.append(_safe_cell(analysis.get("timestamp", "N/A")))
    return base


def create_excel_export(analyses: list) -> BytesIO:
    """Create Excel workbook from analysis results using openpyxl directly."""
    wb = Workbook()

    summary_ws = wb.active
    summary_ws.title = "Summary"
    summary_ws.append(["Metric", "Value"])
    avg_score = round(sum(a.get("business_score", 0) for a in analyses) / len(analyses), 1) if analyses else 0
    for row in [
        ("Total Profiles", len(analyses)),
        ("B2B Count", sum(1 for a in analyses if a.get("category") == "B2B")),
        ("B2C Count", sum(1 for a in analyses if a.get("category") == "B2C")),
        ("Average Score", avg_score),
        ("High Interest", sum(1 for a in analyses if a.get("interest_level") == "High")),
        ("Medium Interest", sum(1 for a in analyses if a.get("interest_level") == "Medium")),
        ("Low Interest", sum(1 for a in analyses if a.get("interest_level") == "Low")),
    ]:
        summary_ws.append(list(row))

    details_ws = wb.create_sheet(title="Detailed Results")
    details_ws.append(EXCEL_HEADERS)
    for analysis in analyses:
        details_ws.append(_analysis_to_row(analysis, include_ai_details=True))

    for ws in (summary_ws, details_ws):
        for col_idx, column_cells in enumerate(ws.columns, start=1):
            max_length = max((len(str(cell.value)) if cell.value is not None else 0) for cell in column_cells)
            ws.column_dimensions[get_column_letter(col_idx)].width = min(max_length + 2, 50)

    output = BytesIO()
    wb.save(output)
    output.seek(0)
    return output


def create_csv_export(analyses: list) -> str:
    """Create CSV string from analysis results using stdlib csv."""
    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerow(CSV_HEADERS)
    for analysis in analyses:
        writer.writerow(_analysis_to_row(analysis, include_ai_details=False))
    return buffer.getvalue()
