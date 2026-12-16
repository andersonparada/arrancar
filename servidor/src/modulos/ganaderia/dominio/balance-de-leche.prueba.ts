import { describe, expect, it } from 'vitest';
import {
  armarBalanceDeLeche,
  periodoDe,
  type ControlParaBalance,
  type EntregaParaBalance,
  type OrdenoParaBalance,
} from './balance-de-leche.js';

const ordeno = (cambios: Partial<OrdenoParaBalance> = {}): OrdenoParaBalance => ({
  fecha: '2026-11-03',
  localidadId: 'finca',
  especie: 'bovino',
  litrosTotales: '100.00',
  litrosEntregados: '80.00',
  litrosATerneros: '10.00',
  litrosConsumoInterno: '5.00',
  litrosDescartados: '3.00',
  litrosMerma: '2.00',
  ...cambios,
});

const entrega = (cambios: Partial<EntregaParaBalance> = {}): EntregaParaBalance => ({
  fecha: '2026-11-03',
  localidadId: 'finca',
  especie: 'bovino',
  compradorId: 'planta',
  comprador: 'Planta',
  litros: '40.00',
  ...cambios,
});

const balance = (datos: {
  ordenos?: OrdenoParaBalance[];
  entregas?: EntregaParaBalance[];
  controles?: ControlParaBalance[];
  fincas?: Map<string, string>;
}) =>
  armarBalanceDeLeche({ ordenos: [], entregas: [], controles: [], fincas: new Map(), periodo: 'quincena', ...datos });

describe('el balance de leche', () => {
  it('pone el nombre de la finca en el resumen y en el control contra el tanque', () => {
    const fincas = new Map([['loc-1', 'La Esperanza']]);
    const { resumen, controlContraTanque } = balance({
      fincas,
      ordenos: [ordeno({ localidadId: 'loc-1' })],
      controles: [{ fecha: '2026-11-03', localidadId: 'loc-1', especie: 'bovino', litros: '10' }],
    });

    expect(resumen[0]?.localidadNombre).toBe('La Esperanza');
    expect(controlContraTanque[0]?.localidadNombre).toBe('La Esperanza');
  });

  it('suma por mes, finca y especie y da el porcentaje de merma', () => {
    const { resumen } = balance({
      ordenos: [ordeno(), ordeno({ fecha: '2026-11-20' }), ordeno({ especie: 'caprino' })],
    });

    expect(resumen).toHaveLength(2);
    expect(resumen.find((fila) => fila.especie === 'bovino')).toMatchObject({
      mes: '2026-11',
      producida: '200.00',
      entregada: '160.00',
      aTerneros: '20.00',
      consumoInterno: '10.00',
      descartada: '6.00',
      merma: '4.00',
      mermaPorcentaje: 2,
    });
  });

  it('producida es la suma de sus destinos', () => {
    const [fila] = balance({ ordenos: [ordeno()] }).resumen;
    const destinos = [fila!.entregada, fila!.aTerneros, fila!.consumoInterno, fila!.descartada, fila!.merma];

    expect(destinos.reduce((suma, litros) => suma + Number(litros), 0)).toBe(Number(fila!.producida));
  });

  it('separa las entregas por comprador y quincena; el mismo nombre sin tercero se junta', () => {
    const { entregasPorComprador } = balance({
      entregas: [
        entrega(),
        entrega({ fecha: '2026-11-10', litros: '10.50' }),
        entrega({ fecha: '2026-11-20' }),
        entrega({ compradorId: null, comprador: 'Doña Rosa', litros: '5.00' }),
        entrega({ compradorId: null, comprador: 'doña rosa', litros: '5.00' }),
      ],
    });

    expect(entregasPorComprador).toEqual([
      { periodo: '2026-11-Q1', compradorId: null, comprador: 'Doña Rosa', litros: '10.00' },
      { periodo: '2026-11-Q1', compradorId: 'planta', comprador: 'Planta', litros: '50.50' },
      { periodo: '2026-11-Q2', compradorId: 'planta', comprador: 'Planta', litros: '40.00' },
    ]);
  });

  it('por mes junta las dos quincenas', () => {
    const { entregasPorComprador } = armarBalanceDeLeche({
      ordenos: [],
      controles: [],
      fincas: new Map(),
      periodo: 'mes',
      entregas: [entrega(), entrega({ fecha: '2026-11-20' })],
    });

    expect(entregasPorComprador).toMatchObject([{ periodo: '2026-11', litros: '80.00' }]);
  });

  it('contrasta el control por hembra con el tanque en los días que tienen control', () => {
    const { controlContraTanque } = balance({
      ordenos: [ordeno(), ordeno(), ordeno({ fecha: '2026-11-04' })],
      controles: [
        { fecha: '2026-11-03', localidadId: 'finca', especie: 'bovino', litros: '30.00' },
        { fecha: '2026-11-03', localidadId: 'finca', especie: 'bovino', litros: '25.50' },
      ],
    });

    expect(controlContraTanque).toEqual([
      {
        fecha: '2026-11-03',
        localidadId: 'finca',
        localidadNombre: 'Otra finca',
        especie: 'bovino',
        litrosControlados: '55.50',
        litrosDelTanque: '200.00',
        diferencia: '144.50',
      },
    ]);
  });

  it('el período de una fecha: quincena y mes', () => {
    expect(periodoDe('2026-11-15', 'quincena')).toBe('2026-11-Q1');
    expect(periodoDe('2026-11-16', 'quincena')).toBe('2026-11-Q2');
    expect(periodoDe('2026-11-16', 'mes')).toBe('2026-11');
  });
});
