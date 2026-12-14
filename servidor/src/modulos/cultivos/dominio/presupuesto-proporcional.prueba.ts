import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { presupuestoProporcional } from './presupuesto-proporcional.js';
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

const copiar = (renglones: RenglonDePresupuesto[], [trasladada, origen] = [500, 2000], fecha = '2026-07-15') =>
  presupuestoProporcional(renglones, {
    fechaDeLaDivision: fecha,
    proporcion: { trasladadaCentesimas: trasladada, delOrigenCentesimas: origen },
    contexto: delNuevo,
  }).map((copia) => copia.instantanea());

describe('presupuestoProporcional', () => {
  it('escala el monto por el área que pasó y lo pone en el ciclo nuevo', () => {
    const [copia] = copiar([renglon({ monto: '100.00' })]);
    expect(copia).toMatchObject({ montoCentavos: 2500, cicloId: 'nuevo' });
  });

  it('con cantidad y costo unitario escala la cantidad y el monto sale del producto', () => {
    const [copia] = copiar([renglon({ cantidad: '10', costoUnitario: '3', unidad: 'qq', monto: null })]);
    expect(copia).toMatchObject({ cantidad: '2.5000', costoUnitario: '3', montoCentavos: 750 });
  });

  it('redondea la mitad hacia arriba y descarta lo que queda en cero', () => {
    const copias = copiar([renglon({ monto: '0.02' }), renglon({ monto: '0.01' }), renglon({ monto: '0.06' })], [1, 4]);
    expect(copias.map((copia) => copia.montoCentavos)).toEqual([1, 2]);
  });

  it('solo copia desde el mes de la división, y el del mes mismo sí', () => {
    const copias = copiar([
      renglon({ mes: '2026-06-01' }),
      renglon({ mes: '2026-07-01' }),
      renglon({ mes: '2026-09-01' }),
    ]);
    expect(copias.map((copia) => copia.mes)).toEqual(['2026-07-01', '2026-09-01']);
  });

  it('no inventa renglones si el área del origen es cero', () => {
    expect(copiar([renglon({})], [0, 0])).toEqual([]);
  });
});
