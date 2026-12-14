// Quotes fields containing ',', '"', '\r', or '\n' and doubles embedded '"'
// per RFC 4180 quoting rules.
function escapeCsvField(value: unknown): string {
  const str = String(value);

  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function downloadCsv(
  data: Record<string, any[]>,
  idColumn: string,
  filename: string,
  visiblePoints?: boolean[]
) {
  const keys = Object.keys(data);
  const header = keys.sort((key) => (key === idColumn ? -1 : 1));

  const otherRows = data[keys[0]]
    .map((_, i) => header.map((key) => data[key][i]))
    .filter((_, i) => visiblePoints?.[i] ?? true)
    .map((row) =>
      row
        // represent null values as NA
        .map((value) =>
          value === null || value === undefined || Number.isNaN(value)
            ? "NA"
            : value
        )
    );

  const csv = [header, ...otherRows]
    .map((row) => row.map(escapeCsvField).join(","))
    .join("\r\n");
  const link = document.createElement("a");
  link.href = `data:text/csv,${encodeURIComponent(csv)}`;
  link.download = filename;

  link.click();
}
