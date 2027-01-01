import { describe, expect, it } from 'vitest';
import { armarRendimiento } from './rendimiento.js';
import type { LoteRendido, ProductoRendido } from './rendimiento-de-lote.js';

const libras = (n: number) => n * 10_000;

const producto = (nombre: string, cuanto: number, sePesa = true): ProductoRendido => ({
  ...{ articuloId: nombre, nombre, unidad: sePesa ? 'Libra' : 'Litro' },
  ...{ buena: libras(cuanto), danada: 0, libras: sePesa ? libras(cuanto) : null },
  ...{ costoCentavos: cuanto * 100, ventaCentavos: cuanto * 150 },
});

const res = (cambios: Partial<LoteRendido> = {}): LoteRendido => ({
  ...{ numero: 1, fecha: '2026-12-01', recetaId: 'res', receta: 'Res', unidad: 'Libra', preparada: libras(100) },
  ...{ pesos: { entrada: libras(100), salida: libras(90) }, principal: null, normal: 95 },
  productos: [producto('Posta', 90)],
  ...cambios,
});

const leche = (litros: number, queso: number): LoteRendido => ({
  ...res({ recetaId: 'queso', receta: 'Queso', unidad: 'Litro', preparada: libras(litros), pesos: null, normal: 4 }),
  principal: { nombre: 'Queso', unidad: 'Libra', salio: libras(queso) },
  productos: [producto('Queso', queso), producto('Suero', 80, false)],
});

const seccion = (reporte: ReturnType<typeof armarRendimiento>, clave: string) =>
  reporte.secciones.find((s) => s.clave === clave)!.filas;

const armar = (lotes: LoteRendido[], verCostos = true) =>
  armarRendimiento({ lotes, hayPendiente: false }, { verCostos });

describe('el rendimiento de varios lotes de una receta', () => {
  it('pesa cada lote por lo que le entró, y lo normal solo con los que lo tienen', () => {
    const grande = res({ numero: 2, preparada: libras(300), pesos: { entrada: libras(300), salida: libras(294) } });
    const reporte = armar([res(), { ...grande, normal: null }]);

    expect(seccion(reporte, 'recetas')).toMatchObject([
      { lotes: 2, entro: '400', salio: '384', merma: '16', real: '96', normal: '95', diferencia: '1' },
    ]);
  });

  it('en litros por libra divide el total entre el total, sin columnas de peso si nada se pesa entero', () => {
    const reporte = armar([leche(100, 25), leche(100, 20)]);

    expect(seccion(reporte, 'recetas')).toMatchObject([
      { real: '4.44', normal: '4', medida: 'litro por libra de Queso' },
    ]);
    expect(reporte.columnas.map((c) => c.clave)).not.toContain('salio');
    expect(seccion(reporte, 'productos')).toMatchObject([
      { producto: 'Queso', rinde: '4.44', medida: 'litro por libra' },
      { producto: 'Suero', salio: '160', rinde: '1.25', medida: 'litro por litro' },
    ]);
  });

  it('sin ver costos no viaja ningún monto', () => {
    const reporte = armar([res()], false);

    expect(reporte.totales).toBeNull();
    expect(JSON.stringify(reporte)).not.toMatch(/costo|venta|unitario/i);
  });
});
