export function PrintButton() {
  return (
    <div className="print-action no-print">
      <button type="button" className="action no-print" onClick={() => window.print()}>
        Print or save as PDF
      </button>
      <p className="muted print-action__hint">
        In the print dialog choose Save as PDF and untick Headers and footers.
      </p>
    </div>
  )
}
