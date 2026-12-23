import { describe, expect, it } from 'vitest';
import {
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  ConsultasDeChequesEnCirculacionFijas,
  LigasDeMovimientosFijas,
  PoliticaDeVencimientoFija,
} from '../../../pruebas/dobles-de-cheques-en-circulacion.js';
import type { ChequeEnCirculacionCrudo } from '../../puertos/consultas-de-cheques-en-circulacion.js';
import { ReporteDeChequesCaducos } from './reporte-de-cheques-caducos.js';

const operador = operadorDePrueba();

const cheque = (cambios: Partial<ChequeEnCirculacionCrudo>): ChequeEnCirculacionCrudo => ({
  parteDeApertura: null,
  moduloDeOrigen: null,
  chequeId: 'c-1',
  movimientoId: 'm-1',
  cuentaBancariaId: 'cb-1',
  cuentaBancariaNombre: 'Monetaria',
  serie: null,
  numero: 1,
  fecha: '2026-01-10',
  beneficiario: 'Proveedor',
  monto: '100.50',
  moneda: 'GTQ',
  montoEnQuetzales: '100.50',
  mesConciliado: false,
  ...cambios,
});

function armar(cheques: ChequeEnCirculacionCrudo[], mesesDeLaVariable = 7) {
  const consultas = new ConsultasDeChequesEnCirculacionFijas(cheques);
  const reporte = new ReporteDeChequesCaducos({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas,
    politicaDeVencimiento: new PoliticaDeVencimientoFija(mesesDeLaVariable),
    reloj: new RelojFijo('2026-09-29'),
    ligas: new LigasDeMovimientosFijas(),
  });
  return { consultas, reporte };
}

describe('reporte de cheques caducos', () => {
  it('usa la variable de la empresa: corte a 7 meses, días de antigüedad, origen suelto y totales en centavos', async () => {
    const { reporte } = armar([
      cheque({}),
      cheque({ chequeId: 'c-2', numero: 2, monto: '0.10', montoEnQuetzales: '0.10' }),
    ]);

    const resultado = await reporte.ejecutar(operador);

    expect(resultado).toMatchObject({
      mesesDeAntiguedad: 7,
      fechaDeCorte: '2026-02-28',
      totalDeCheques: 2,
      montoTotal: '100.60',
    });
    expect(resultado.cheques[0]).toMatchObject({ diasDeAntiguedad: 262, origen: 'suelto' });
  });

  it('con cheques en dólares suma los equivalentes en quetzales y separa los totales por moneda', async () => {
    const { reporte } = armar([
      cheque({}),
      cheque({ chequeId: 'c-2', numero: 2, monto: '10.00', moneda: 'USD', montoEnQuetzales: '75.00' }),
      cheque({ chequeId: 'c-3', numero: 3, monto: '5.50', moneda: 'USD', montoEnQuetzales: '41.25' }),
    ]);

    const resultado = await reporte.ejecutar(operador);

    expect(resultado.montoTotal).toBe('216.75');
    expect(resultado.porMoneda).toEqual([
      { moneda: 'GTQ', cantidad: 1, monto: '100.50' },
      { moneda: 'USD', cantidad: 2, monto: '15.50' },
    ]);
  });

  it.each([
    [null, null, 'suelto'],
    [null, 'planilla', 'planilla'],
    [null, 'caja-chica', 'caja_chica'],
    [null, 'cuentas-por-liquidar', 'cuentas_por_liquidar'],
    ['cheque_posfechado' as const, 'cuentas-por-pagar', 'cuentas_por_pagar'],
    ['cheque_en_circulacion' as const, 'cuentas-por-pagar', 'apertura'],
  ])('parte %s y módulo %s: origen %s', async (parteDeApertura, moduloDeOrigen, origen) => {
    const reporte = new ReporteDeChequesCaducos({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      consultas: new ConsultasDeChequesEnCirculacionFijas([cheque({ parteDeApertura, moduloDeOrigen })]),
      politicaDeVencimiento: new PoliticaDeVencimientoFija(7),
      reloj: new RelojFijo('2026-09-29'),
      ligas: new LigasDeMovimientosFijas(),
    });

    const resultado = await reporte.ejecutar(operador);

    expect(resultado.cheques[0]).toMatchObject({ origen, moduloDeOrigen });
  });

  it('lo que otro módulo rechazaría anular sale sin casilla y con su liga', async () => {
    const liga = { modulo: 'planilla', clase: 'origen', situacion: 'vigente', documentos: [] } as const;
    const ligadas = new Map([['m-1', { impide: ['anular'] as const, ligas: [liga] }]]);
    const reporte = new ReporteDeChequesCaducos({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      consultas: new ConsultasDeChequesEnCirculacionFijas([
        cheque({ movimientoId: 'm-1' }),
        cheque({ chequeId: 'c-2', movimientoId: 'm-2', numero: 2 }),
      ]),
      politicaDeVencimiento: new PoliticaDeVencimientoFija(7),
      reloj: new RelojFijo('2026-09-29'),
      ligas: new LigasDeMovimientosFijas(ligadas),
    });

    const { cheques } = await reporte.ejecutar(operador);

    expect(cheques.map(({ puedeAnular, ligas }) => ({ puedeAnular, ligas }))).toEqual([
      { puedeAnular: false, ligas: [liga] },
      { puedeAnular: true, ligas: [] },
    ]);
  });

  it('el filtro de meses manda sobre la variable', async () => {
    const { consultas, reporte } = armar([], 7);

    const resultado = await reporte.ejecutar(operador, { meses: 2, cuentaBancariaId: 'cb-9', beneficiario: 'Ana' });

    expect(resultado.mesesDeAntiguedad).toBe(2);
    expect(consultas.consultadas).toEqual([
      { fechaDeCorte: '2026-07-29', cuentaBancariaId: 'cb-9', beneficiario: 'Ana' },
    ]);
  });

  it('no entra lo que no es anterior al corte y sin cheques los totales son cero', async () => {
    const { reporte } = armar([cheque({ fecha: '2026-02-28' })]);

    const resultado = await reporte.ejecutar(operador);

    expect(resultado).toMatchObject({ totalDeCheques: 0, montoTotal: '0.00', cheques: [] });
  });
});
