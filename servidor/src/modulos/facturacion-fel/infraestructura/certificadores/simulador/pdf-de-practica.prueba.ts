import { describe, expect, it } from 'vitest';
import { pdfDePractica } from './pdf-de-practica.js';

describe('PDF del simulador', () => {
  it('es un PDF que dice que es de práctica y trae la autorización', () => {
    const texto = Buffer.from(pdfDePractica('AB-(1)')).toString('latin1');
    expect(texto.startsWith('%PDF-1.4')).toBe(true);
    expect(texto).toContain('PR\\301CTICA: SIN VALIDEZ FISCAL');
    expect(texto).toContain('AB-\\(1\\)');
    const tabla = Number(/startxref\n(\d+)/.exec(texto)![1]);
    expect(texto.slice(tabla, tabla + 4)).toBe('xref');
  });
});
