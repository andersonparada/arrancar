import { describe, expect, it } from 'vitest';
import type { DatosDelReporte, RubroDelReporte } from './entrada.js';
import { rubrosPasados } from './excedidos.js';

const rubro = (id: string, mide: 'gasto' | 'compra'): RubroDelReporte => ({
  ...{ id, nombre: id, grupo: null, orden: 1, mide },
  cuentaIds: [],
  conceptoIds: ['abono'],
});

const datos = (rubros: RubroDelReporte[], conInventarios = false): DatosDelReporte => ({
  periodo: { mesInicial: '2027-01-01', meses: 12 },
  fuentes: { gasto: 'libro', ingreso: null, compra: 'libro', inversion: 'libro' },
  rubros,
  renglones: rubros.map(({ id }) => ({
    ...{ rubroId: id, mes: '2027-03-01' },
    originalCentavos: 4_000_000,
    vigenteCentavos: 4_000_000,
  })),
  cuentas: [],
  contable: [],
  compras: [],
  sinContabilizar: [],
  siembras: null,
  conCultivos: false,
  conInventarios,
});

/** Q50,000 de abono; sin bodega toda línea se pide como gasto. */
const orden = {
  lineas: [
    {
      ...{ medida: 'gasto' as const, conceptoId: 'abono', fecha: '2027-03-15' },
      ...{ sinIvaCentavos: 5_000_000, cuentaId: null },
    },
  ],
  yaContadas: false,
};

const pasado = (nombre: string) => ({ rubro: nombre, porCentavos: 1_000_000 });

describe('rubros que una orden deja pasados', () => {
  it('sin Inventarios, lo que solo lleva un rubro de compra se avisa en ese rubro', () => {
    expect(rubrosPasados(datos([rubro('bodega', 'compra')]), orden)).toEqual([pasado('bodega')]);
  });

  it('sin Inventarios, si lo llevan un rubro de gasto y otro de compra se revisan los dos', () => {
    const rubros = [rubro('gasto', 'gasto'), rubro('bodega', 'compra')];

    expect(rubrosPasados(datos(rubros), orden)).toEqual(expect.arrayContaining([pasado('gasto'), pasado('bodega')]));
    expect(rubrosPasados(datos(rubros), orden)).toHaveLength(2);
  });

  it('con Inventarios, una línea de gasto solo se revisa contra el gasto', () => {
    const rubros = [rubro('gasto', 'gasto'), rubro('bodega', 'compra')];

    expect(rubrosPasados(datos(rubros, true), orden)).toEqual([pasado('gasto')]);
  });
});
