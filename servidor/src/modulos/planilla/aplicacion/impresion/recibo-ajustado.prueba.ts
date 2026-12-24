import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { DetalleDeNovedad, LineaImprimible } from '../dto/impresion.dto.js';
import { armarBoleta } from './boleta-de-pago.js';

const tarea = (id: string, datos: { cantidad: string; valor: string | null; monto: string }) =>
  lineaDePrueba({ id, novedadId: id, conceptoId: 'destajo', nombreDelConcepto: 'Destajo', ...datos });

const novedad = (novedadId: string, cambios: Partial<DetalleDeNovedad> = {}): DetalleDeNovedad => ({
  novedadId,
  fecha: '2026-01-12',
  clase: 'unidades',
  labores: [],
  unidad: 'Caja',
  causa: null,
  parte: '1.0000',
  pagadaAparte: false,
  ...cambios,
});

const agrupada = (lineas: LineaImprimible[], detalle: DetalleDeNovedad[]) =>
  armarBoleta(reciboDePrueba({ lineas }), { mostrarAportesPatronales: false, detalle }).ingresos[0]!;

const filaDe = (linea: LineaImprimible) =>
  armarBoleta(reciboDePrueba({ lineas: [linea] }), { mostrarAportesPatronales: false, detalle: [] }).ingresos[0]!;

const sueldo = (cambios: Partial<LineaImprimible> = {}) =>
  lineaDePrueba({ origen: 'condicion', cantidad: '15.00', valor: '4200.00', monto: '2100.00', ...cambios });

describe('lo ajustado a mano, el permiso con goce y las cantidades con su unidad', () => {
  it('la línea ajustada sin cantidad también lo dice', () => {
    const fijo = lineaDePrueba({ cantidad: null, valor: null, monto: '75.00', motivoDeAjuste: 'Interno' });

    expect(filaDe(fijo)).toMatchObject({ detalle: '', nota: 'Monto ajustado por la empresa' });
  });

  it('el permiso con goce se distingue del jornal', () => {
    const permiso = lineaDePrueba({ origen: 'sistema', cantidad: '1.00', valor: '128.0000', monto: '128.00' });

    expect(filaDe(permiso)).toMatchObject({ detalle: '1 día × 128.00', nota: 'Permiso con goce de salario' });
  });

  it('las cantidades sin precio por unidad llevan su unidad', () => {
    expect(filaDe(sueldo({ cantidad: '7.00', valor: '375.00', monto: '100.00' }))).toMatchObject({ detalle: '7 días' });
    const extra = lineaDePrueba({ naturaleza: 'salario_extraordinario', origen: 'condicion', valor: null });

    expect(filaDe(extra)).toMatchObject({ detalle: '5 horas', nota: 'Incluye el recargo de la hora extra' });
  });

  it('el jornal agrupado con un día ajustado no deduce ningún precio y lo dice', () => {
    const lineas = [
      tarea('a', { cantidad: '1.00', valor: null, monto: '100.00' }),
      tarea('b', { cantidad: '1.00', valor: null, monto: '100.00' }),
    ];
    lineas[0] = { ...lineas[0]!, motivoDeAjuste: 'Interno', origen: 'ajuste_manual' };
    const dias = ['a', 'b'].map((id) => novedad(id, { clase: 'dias', unidad: null }));
    const boleta = armarBoleta(reciboDePrueba({ lineas }), { mostrarAportesPatronales: false, detalle: dias });

    expect(boleta.ingresos[0]).toMatchObject({ detalle: '2 días', nota: 'Incluye un monto ajustado por la empresa' });
    expect(boleta.trabajado?.filas.map((fila) => fila.precio)).toEqual(['', '']);
    expect(boleta.trabajado?.notas).toEqual(['12/01/2026: monto ajustado por la empresa.']);
  });

  it('la tarea ajustada no muestra un precio, y con todas las horas extra ajustadas no promete el recargo', () => {
    const lineas = [{ ...tarea('a', { cantidad: '2.00', valor: '6.5000', monto: '10.00' }), motivoDeAjuste: 'X' }];
    const extra = [{ ...lineas[0]!, naturaleza: 'salario_extraordinario' as const }];
    const detalleDeHoras = [novedad('a', { clase: 'horas', unidad: null })];
    const deHoras = armarBoleta(reciboDePrueba({ lineas: extra }), {
      mostrarAportesPatronales: false,
      detalle: detalleDeHoras,
    });

    expect(agrupada(lineas, [novedad('a')])).toMatchObject({ detalle: '2 cajas' });
    expect(deHoras.trabajado?.notas).toEqual(['12/01/2026: monto ajustado por la empresa.']);
  });
});

describe('los complementos ajustados', () => {
  it('conservan sus fechas y dicen que incluyen un monto ajustado', () => {
    const complemento = lineaDePrueba({
      conceptoId: 'complemento',
      cantidad: null,
      valor: null,
      origen: 'ajuste_manual',
      motivoDeAjuste: 'Interno',
      fecha: '2026-01-12',
      monto: '10.00',
    });

    expect(agrupada([complemento], [])).toMatchObject({
      nota: '(12 de enero). Incluye un monto ajustado por la empresa',
    });
  });
});
