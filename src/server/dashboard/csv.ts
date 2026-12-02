import { minorToDecimalString, type Currency } from "@/server/money";

export interface CsvTransaction {
  date: string;
  type: string;
  status: string;
  customer: string;
  items: string;
  description: string;
  amountMinor: number;
}

/** Quotes a CSV cell and neutralises spreadsheet formulas (=, +, -, @ at the start). */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function transactionsCsv(rows: CsvTransaction[], currency: Currency): string {
  const header = [
    "date",
    "type",
    "status",
    "customer",
    "items",
    "description",
    `amount_${currency}`,
  ];
  const lines = rows.map((r) =>
    [
      r.date,
      r.type,
      r.status,
      r.customer,
      r.items,
      r.description,
      minorToDecimalString(r.amountMinor, currency),
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n";
}
