// pdf.js's own worker (#88), started only when a PDF is opened. It parses the
// file off the page's thread; like every app file it may only reach this site.
import 'pdfjs-dist/build/pdf.worker.min.mjs'
