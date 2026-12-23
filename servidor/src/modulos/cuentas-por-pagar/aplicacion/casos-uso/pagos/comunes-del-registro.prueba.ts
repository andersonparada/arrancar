import { describe, expect, it } from 'vitest';
import { exigirFechaDesdeElInicio } from './comunes-del-registro.js';
import type { LineaRevisada } from './dependencias-de-pagos.js';

const lineaDe = (origen: string) => [{ fila: { documento: { origen } } } as unknown as LineaRevisada];
const INICIO = '2026-01-01';

describe('la fecha de un pago que ya viene dada', () => {
  it('rechaza pagar un saldo inicial antes de la fecha de inicio y acepta ese mismo día', () => {
    expect(() => exigirFechaDesdeElInicio('2025-12-31', lineaDe('saldo_inicial'), INICIO)).toThrow('01/01/2026');
    expect(() => exigirFechaDesdeElInicio(INICIO, lineaDe('saldo_inicial'), INICIO)).not.toThrow();
  });

  it('no limita los documentos del Libro de compras', () => {
    expect(() => exigirFechaDesdeElInicio('2025-12-31', lineaDe('libro_de_compras'), INICIO)).not.toThrow();
  });
});
