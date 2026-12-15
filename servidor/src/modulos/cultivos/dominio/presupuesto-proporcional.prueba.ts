import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { repartirPresupuesto } from './presupuesto-proporcional.js';
import { RenglonDePresupuesto, type DatosDeRenglon } from './renglon-de-presupuesto.js';

const empresaId = Identificador.desde<'Empresa'>(crypto.randomUUID());
const delOrigen = { empresaId, cicloId: 'origen', localidadId: 'loc' };
const delNuevo = { empresaId, cicloId: 'nuevo', localidadId: 'loc' };

const datos = (cambios: Partial<DatosDeRenglon>): DatosDeRenglon => ({
  rubroId: crypto.randomUUID(),
  tipoDeLaborId: null,
  articuloId: null,
  concepto: 'Abono',
  mes: '2026-08-01',
  cantidad: null,
  unidad: null,
  costoUnitario: null,
  monto: '100.00',
  ...cambios,
});

const renglon = (cambios: Partial<DatosDeRenglon>) => RenglonDePresupuesto.crear(delOrigen, datos(cambios));

const repartir = (renglones: RenglonDePresupuesto[], [trasladada, origen] = [500, 2000]) =>
  repartirPresupuesto(renglones, {
    proporcion: { trasladadaCentesimas: trasladada, delOrigenCentesimas: origen },
    contexto: delNuevo,
  });

const copias = (renglones: RenglonDePresupuesto[], proporcion?: [number, number]) =>
  repartir(renglones, proporcion).map((r) => r.copia.instantanea());

describe('repartirPresupuesto', () => {
  it('rebaja el origen y da al nuevo la misma parte: origen + nuevo = el original', () => {
    const [reparto] = repartir([renglon({ monto: '100.00' })]);
    expect(reparto!.copia.instantanea()).toMatchObject({ montoCentavos: 2500, cicloId: 'nuevo' });
    expect(reparto!.origen.instantanea()).toMatchObject({ montoCentavos: 7500, cicloId: 'origen' });
    expect(reparto!.eliminarOrigen).toBe(false);
    expect(reparto!.rebaja).toMatchObject({
      montoRebajadoCentavos: 2500,
      cantidadRebajada: null,
      renglonNuevoId: null,
    });
  });

  it('no modifica el renglón recibido', () => {
    const original = renglon({ monto: '100.00' });
    repartir([original]);
    expect(original.instantanea().montoCentavos).toBe(10000);
  });

  it('con cantidad y costo unitario parte la cantidad y recalcula el monto de cada lado', () => {
    const [reparto] = repartir([renglon({ cantidad: '10', costoUnitario: '3', unidad: 'qq', monto: null })]);
    expect(reparto!.copia.instantanea()).toMatchObject({ cantidad: '2.5000', montoCentavos: 750 });
    expect(reparto!.origen.instantanea()).toMatchObject({ cantidad: '7.5000', montoCentavos: 2250 });
    expect(reparto!.rebaja).toMatchObject({ cantidadRebajada: '2.5000', montoRebajadoCentavos: 750 });
  });

  it('lo que queda en el origen es el original menos la copia, sin redondear aparte', () => {
    const montos = ['0.01', '0.02', '0.03', '0.07', '33.33', '99.99'];
    for (const proporcion of [
      [1, 3],
      [1, 4],
      [2, 3],
      [7, 9],
    ] as Array<[number, number]>) {
      for (const reparto of repartir(
        montos.map((monto) => renglon({ monto })),
        proporcion,
      )) {
        const suma = reparto.origen.instantanea().montoCentavos + reparto.copia.instantanea().montoCentavos;
        const original = reparto.rebaja.montoRebajadoCentavos + reparto.origen.instantanea().montoCentavos;
        expect(suma).toBe(original);
      }
    }
    const [reparto] = repartir([renglon({ monto: '33.33' })], [1, 3]);
    expect(reparto!.copia.instantanea().montoCentavos + reparto!.origen.instantanea().montoCentavos).toBe(3333);
  });

  it('reparte todos los meses, también los anteriores a la división', () => {
    const lista = copias([
      renglon({ mes: '2026-06-01' }),
      renglon({ mes: '2026-07-01' }),
      renglon({ mes: '2026-09-01' }),
    ]);
    expect(lista.map((copia) => copia.mes)).toEqual(['2026-06-01', '2026-07-01', '2026-09-01']);
  });

  it('redondea la mitad hacia arriba y no toca el renglón cuya parte queda en cero', () => {
    const lista = repartir(
      [renglon({ monto: '0.02' }), renglon({ monto: '0.01' }), renglon({ monto: '0.06' })],
      [1, 4],
    );
    expect(lista.map((r) => r.copia.instantanea().montoCentavos)).toEqual([1, 2]);
    expect(lista.map((r) => r.origen.instantanea().montoCentavos)).toEqual([1, 4]);
  });

  it('el renglón que se queda sin nada se borra', () => {
    const [monto] = repartir([renglon({ monto: '0.01' })], [3, 4]);
    expect(monto).toMatchObject({ eliminarOrigen: true });
    const [cantidad] = repartir([renglon({ cantidad: '0.0001', costoUnitario: '5', monto: null })], [3, 4]);
    expect(cantidad).toMatchObject({ eliminarOrigen: true });
  });

  it('en cadena: la segunda división reparte lo que quedó y los tres suman el original', () => {
    const [primera] = repartir([renglon({ monto: '100.00' })], [500, 2000]);
    const [segunda] = repartir([primera!.origen], [1000, 1500]);
    const total = [primera!.copia, segunda!.copia, segunda!.origen].map((r) => r.instantanea().montoCentavos);
    expect(total).toEqual([2500, 5000, 2500]);
    expect(total.reduce((a, b) => a + b)).toBe(10000);
  });

  it('no inventa renglones si el área del origen es cero', () => {
    expect(repartir([renglon({})], [0, 0])).toEqual([]);
  });
});
