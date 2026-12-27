// Shared UTF-8 CSV tokenizer: physical line numbers, multiline cells and escaped quotes.
export type RawCsvRecord = {
  line: number
  record: Record<string, string>
  structuralIssues: string[]
}
export function parseCsvRecords(
  source: string,
  requiredHeaders: readonly string[],
  maxRows: number,
  itemName: string,
): RawCsvRecord[] {
  source = source.replace(/^\uFEFF/, '')
  const output: { line: number; cells: string[] }[] = []
  let cells: string[] = []
  let cell = ''
  let quoted = false
  let closedQuote = false
  let line = 1
  let rowLine = 1

  const pushCell = () => {
    cells.push(cell)
    cell = ''
    closedQuote = false
  }
  const pushRow = () => {
    pushCell()
    if (cells.some((value) => value.trim())) {
      output.push({ line: rowLine, cells })
      if (output.length > maxRows + 1) {
        throw new Error(
          `This CSV contains more than ${maxRows.toLocaleString('en-IN')} ${itemName}. Split it into smaller CSV files and upload one at a time.`,
        )
      }
    }
    cells = []
  }

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"'
          i++
        } else {
          quoted = false
          closedQuote = true
        }
      } else if (char === '\r' || char === '\n') {
        if (char === '\r' && source[i + 1] === '\n') i++
        cell += '\n'
        line++
      } else cell += char
      continue
    }

    if (char === ',') pushCell()
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && source[i + 1] === '\n') i++
      pushRow()
      line++
      rowLine = line
    } else if (char === '"' && !cell.trim() && !closedQuote) {
      cell = ''
      quoted = true
    } else if (closedQuote && (char === ' ' || char === '\t')) {
      // Permit harmless whitespace after an escaped CSV field.
    } else if (closedQuote || char === '"') {
      throw new Error(
        `Invalid CSV quoting on line ${line}. Enclose commas, line breaks and quotation marks in properly escaped CSV fields.`,
      )
    } else cell += char
  }
  if (quoted)
    throw new Error(
      `Unclosed quoted field in the row starting on line ${rowLine}. Check the quotation marks in your CSV.`,
    )
  pushRow()

  const header = output.shift()
  if (!header)
    throw new Error('This file is empty. Download the CSV template to see the expected format.')
  const names = header.cells.map((value) => value.trim().toLowerCase())
  const missing = requiredHeaders.filter((name) => !names.includes(name))
  if (missing.length)
    throw new Error(
      `Missing required CSV columns: ${missing.join(', ')}. Use the provided template and save as CSV UTF-8.`,
    )
  if (new Set(names).size !== names.length || names.some((name) => !name)) {
    throw new Error(
      'The CSV contains duplicate or empty column headers. Each column must have a unique name.',
    )
  }
  if (!output.length)
    throw new Error(
      itemName === 'questions'
        ? 'The CSV has column headers but no question rows. Add at least one question.'
        : 'The CSV has column headers but no data rows. Add at least one row.',
    )

  return output.map(({ line: sourceLine, cells: values }) => ({
    line: sourceLine,
    record: Object.fromEntries(names.map((key, i) => [key, values[i] ?? ''])),
    structuralIssues:
      values.length === names.length
        ? []
        : [
            `Expected ${names.length} columns, found ${values.length}. Check for missing or unescaped commas.`,
          ],
  }))
}
