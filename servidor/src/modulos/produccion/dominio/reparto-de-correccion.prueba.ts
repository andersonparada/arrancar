import { describe, expect, it } from 'vitest';
import { cruzaUnCorteSemestral, fechaDeAplicacion, marcasDeAprobacion, exigirConfirmaciones } from './correccion.js';
import { repartirCorreccion, type ProductoPorCorregir } from './reparto-de-correccion.js';

const libras = (n: number) => BigInt(n * 10_000);
const producto = (datos: Partial<ProductoPorCorregir>): ProductoPorCorregir => ({
  ...{ articuloId: 'a', nombre: 'Lomo', clase: 'principal', precio: null, valor: null },
  ...{ costo: 100_000, base: libras(50), baseNueva: libras(45) },
  ...datos,
});

describe('repartirCorreccion', () => {
  it('de más, un solo producto: salen 5 lb a 111.11 y el valor sube 111.11', () => {
    const [r] = repartirCorreccion([producto({})]);
    expect([r!.costoNuevo, r!.costoDeLaCantidad, r!.parte]).toEqual([100_000, -11_111, 11_111]);
  });

  it('de menos: entran 5 lb a 100.00 y el valor baja 100.00', () => {
    const [r] = repartirCorreccion([producto({ base: libras(45), baseNueva: libras(50) })]);
    expect([r!.costoDeLaCantidad, r!.parte]).toEqual([10_000, -10_000]);
  });

  it('varios cortes: el total no cambia y la suma de todo es cero', () => {
    const precio = 20_000_000n;
    const filas = repartirCorreccion([
      producto({ precio, valor: 100_000, costo: 50_000 }),
      producto({ articuloId: 'b', precio, valor: 100_000, costo: 50_000, baseNueva: libras(50) }),
    ]);
    expect(filas.reduce((s, f) => s + f.costoNuevo, 0)).toBe(100_000);
    expect(filas.reduce((s, f) => s + f.parte + f.costoDeLaCantidad, 0)).toBe(0);
    expect(filas[1]!.costoDeLaCantidad).toBe(0);
  });

  it('sin ningún peso distinto se rechaza', () => {
    expect(() => repartirCorreccion([producto({ baseNueva: libras(50) })])).toThrow('Ningún peso');
  });
});

describe('reglas de la corrección', () => {
  const quien = { esPropia: true, esElDueno: false, laEmpresaDejaLoPropio: false, motivo: 'x' };

  it('lo propio: ni sin ser dueño ni sin motivo; queda marcado', () => {
    expect(() => marcasDeAprobacion(quien)).toThrow('otra persona');
    expect(() => marcasDeAprobacion({ ...quien, esElDueno: true, motivo: null })).toThrow('por qué');
    expect(marcasDeAprobacion({ ...quien, esElDueno: true }).aprobadaPorElDueno).toBe(true);
    expect(marcasDeAprobacion({ ...quien, laEmpresaDejaLoPropio: true }).autoaprobada).toBe(true);
    expect(marcasDeAprobacion({ ...quien, esPropia: false }).autoaprobada).toBe(false);
  });

  it('fecha: la del lote con el mes abierto; cerrado, hoy, salvo otro año', () => {
    const datos = { fechaDelLote: '2026-12-20', hoy: '2027-01-03' };
    expect(fechaDeAplicacion({ ...datos, mesAbierto: true })).toBe('2026-12-20');
    expect(() => fechaDeAplicacion({ ...datos, mesAbierto: false })).toThrow('otro año');
    expect(cruzaUnCorteSemestral('2026-12-20', '2027-01-03')).toBe(true);
    expect(cruzaUnCorteSemestral('2026-07-01', '2026-07-03')).toBe(false);
  });

  it('pide confirmar los avisos que lo exigen', () => {
    const avisos = [{ codigo: 'baja_el_peso' as const, texto: 'Baja.' }];
    expect(() => exigirConfirmaciones(avisos, {})).toThrow('Baja.');
    expect(() => exigirConfirmaciones(avisos, { errorDePeso: true })).not.toThrow();
  });
});
