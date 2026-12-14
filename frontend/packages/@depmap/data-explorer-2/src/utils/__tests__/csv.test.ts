/// <reference types="jest" />
import { downloadCsv } from "@depmap/utils";

// Lives here rather than beside the function: @depmap/utils has no jest setup
// of its own, and this package's CSV downloads call downloadCsv directly.

// Runs downloadCsv and returns the CSV text and filename it would have
// downloaded, without letting jsdom attempt the navigation.
const captureDownload = (...args: Parameters<typeof downloadCsv>) => {
  const clicked: HTMLAnchorElement[] = [];

  const click = jest
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function captureLink(this: HTMLAnchorElement) {
      clicked.push(this);
    });

  try {
    downloadCsv(...args);
  } finally {
    click.mockRestore();
  }

  expect(clicked).toHaveLength(1);
  const link = clicked[0];
  const prefix = "data:text/csv,";
  expect(link.href.startsWith(prefix)).toBe(true);

  return {
    csv: decodeURIComponent(link.href.slice(prefix.length)),
    filename: link.download,
  };
};

describe("downloadCsv", () => {
  it("puts the id column first", () => {
    const { csv, filename } = captureDownload(
      { score: [1, 2], gene: ["SOX10", "BRAF"] },
      "gene",
      "genes.csv"
    );

    expect(filename).toBe("genes.csv");
    expect(csv).toBe("gene,score\r\nSOX10,1\r\nBRAF,2");
  });

  it("drops the rows that are not visible", () => {
    const { csv } = captureDownload(
      { gene: ["SOX10", "BRAF", "KRAS"], score: [1, 2, 3] },
      "gene",
      "genes.csv",
      [true, false, true]
    );

    expect(csv).toBe("gene,score\r\nSOX10,1\r\nKRAS,3");
  });

  it("writes missing values as NA", () => {
    const { csv } = captureDownload(
      { gene: ["SOX10", "BRAF", "KRAS"], score: [null, undefined, NaN] },
      "gene",
      "genes.csv"
    );

    expect(csv).toBe("gene,score\r\nSOX10,NA\r\nBRAF,NA\r\nKRAS,NA");
  });

  it("quotes a header that contains a comma", () => {
    const { csv } = captureDownload(
      {
        Gene: ["SOX10"],
        "Mean CRISPR (DepMap Public 24Q4+Score, Chronos)": [-1.5],
      },
      "Gene",
      "genes.csv"
    );

    expect(csv).toBe(
      'Gene,"Mean CRISPR (DepMap Public 24Q4+Score, Chronos)"\r\nSOX10,-1.5'
    );
  });

  it("quotes a header that contains a quote and doubles the quote", () => {
    const { csv } = captureDownload(
      { Gene: ["SOX10"], 'Mean "Gene Effect"': [-1.5] },
      "Gene",
      "genes.csv"
    );

    expect(csv).toBe('Gene,"Mean ""Gene Effect"""\r\nSOX10,-1.5');
  });

  it("quotes a cell that contains a comma", () => {
    const { csv } = captureDownload(
      { Category: ["Lung, NSCLC"], Points: [12] },
      "Category",
      "categories.csv"
    );

    expect(csv).toBe('Category,Points\r\n"Lung, NSCLC",12');
  });

  it("doubles the quotes in a cell that contains a quote", () => {
    const { csv } = captureDownload(
      { Category: ['5" fragment', 'Lung, "NSCLC"'], Points: [1, 2] },
      "Category",
      "categories.csv"
    );

    expect(csv).toBe(
      'Category,Points\r\n"5"" fragment",1\r\n"Lung, ""NSCLC""",2'
    );
  });

  it("quotes a cell that contains a line break", () => {
    const { csv } = captureDownload(
      {
        Category: ["first\nsecond", "first\r\nsecond", "first\rsecond"],
        Points: [1, 2, 3],
      },
      "Category",
      "categories.csv"
    );

    expect(csv).toBe(
      'Category,Points\r\n"first\nsecond",1\r\n"first\r\nsecond",2\r\n"first\rsecond",3'
    );
  });

  it("quotes a non-string value whose text contains a comma", () => {
    const { csv } = captureDownload(
      { Category: ["Lung"], Members: [["A", "B"]] },
      "Category",
      "categories.csv"
    );

    expect(csv).toBe('Category,Members\r\nLung,"A,B"');
  });
});
