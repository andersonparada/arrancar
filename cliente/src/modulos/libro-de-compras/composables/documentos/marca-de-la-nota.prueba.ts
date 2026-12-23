import { describe, expect, it } from 'vitest';
import type { ConceptoDeGasto } from '../../servicios/conceptos-de-gasto.api';
import { elegirDestinoDelCosto, lineaVacia } from './lineas-del-documento';
import { laFacturaPropone, proponerMarcaDeLaNota } from './marca-de-la-nota';

const concepto = (id: string, cambios: Partial<ConceptoDeGasto> = {}) =>
  ({ id, esActivoFijo: false, esInventario: false, ...cambios }) as ConceptoDeGasto;
const factura = [
  { conceptoId: 'maquinas', esActivoFijo: true },
  { conceptoId: 'aseo', esActivoFijo: false },
];

describe('la marca de la nota de crédito', () => {
  it('sigue a las líneas de su concepto y, si no lo tiene, a todas', () => {
    expect(laFacturaPropone(factura, 'maquinas')).toBe(true);
    expect(laFacturaPropone(factura, 'aseo')).toBe(false);
    expect(laFacturaPropone(factura, 'otro')).toBe(false);
    expect(laFacturaPropone([factura[0]!], 'otro')).toBe(true);
    expect(laFacturaPropone([], 'otro')).toBe(false);
  });

  it('marca activo fijo y quita inventario; sin factura vuelve al concepto', () => {
    const conceptos = [concepto('maquinas', { esInventario: true })];
    const linea = { ...lineaVacia(), conceptoId: 'maquinas', esInventario: true };
    proponerMarcaDeLaNota([linea], factura, conceptos);
    expect(linea).toMatchObject({ esActivoFijo: true, esInventario: false });
    proponerMarcaDeLaNota([linea], [], conceptos);
    expect(linea).toMatchObject({ esActivoFijo: false, esInventario: true });
  });

  it('no vuelve a proponer si el usuario ya la tocó', () => {
    const linea = { ...lineaVacia(), conceptoId: 'maquinas' };
    elegirDestinoDelCosto(linea, 'activoFijo', false);
    proponerMarcaDeLaNota([linea], factura, [concepto('maquinas')]);
    expect(linea.esActivoFijo).toBe(false);
  });
});
