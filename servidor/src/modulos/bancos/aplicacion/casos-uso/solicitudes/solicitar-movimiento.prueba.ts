import { beforeEach, describe, expect, it } from 'vitest';
import { terceroDePrueba } from '../../../pruebas/dobles-de-terceros.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  CorrelativosEnMemoria,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { NivelesDeAprobacion } from '../../../dominio/aprobaciones/niveles-de-aprobacion.js';
import { ConceptoIncompatible } from '../../../dominio/errores-de-conceptos.js';
import { CuentaBancariaInactiva, TransferenciaALaMismaCuenta } from '../../../dominio/errores.js';
import {
  CONCEPTO_DE_CARGO_DEL_BANCO,
  CONCEPTO_DE_CREDITO,
  CONCEPTO_GENERAL,
  conceptosDeMovimientosDe,
  conceptosSembrados,
} from '../../../pruebas/conceptos-de-prueba.js';
import { CARGA_SIN_FECHA_DE_INICIO } from '../../../pruebas/dobles-de-carga-inicial.js';
import { CuentasPorPagarFijo } from '../../../pruebas/dobles-de-cheques.js';
import { PoliticaDeSobregiroFija } from '../../../pruebas/dobles-de-movimientos.js';
import { AprobadoresFijos, SolicitudesEnMemoria } from '../../../pruebas/dobles-de-solicitudes.js';
import { TransferenciaEntreMonedasNoSeSolicita } from '../../../dominio/errores-de-moneda.js';
import { NoRequiereAprobacion } from '../../errores-de-aprobaciones.js';
import { PuertaDeAprobacion } from '../../puerta-de-aprobacion.js';
import { ReglasDeLaCuenta } from '../../reglas-de-la-cuenta.js';
import { CUENTA, armarEntorno, operador } from '../cheques/soporte-de-pruebas-de-cheques.js';
import { SolicitarMovimiento } from './solicitar-movimiento.js';

/** De Q100.00 una persona; de Q500.00 dos. */
const NIVELES = NivelesDeAprobacion.desde([
  { desdeCentavos: 10_000, aprobadores: 1 },
  { desdeCentavos: 50_000, aprobadores: 2 },
]);
const OTRA_CUENTA = '00000000-0000-4000-8000-000000000002';

let entorno: Awaited<ReturnType<typeof armarEntorno>>;
let solicitudes: SolicitudesEnMemoria;
let solicitar: SolicitarMovimiento;
const aprobadores = new AprobadoresFijos(5);

beforeEach(async () => {
  entorno = await armarEntorno({
    reglasDeAprobacion: { cheques: true, notasDeDebito: true, transferencias: true, niveles: NIVELES },
  });
  solicitudes = new SolicitudesEnMemoria();
  solicitar = new SolicitarMovimiento({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: solicitudes,
    consultas: solicitudes,
    repositorioChequeras: entorno.chequeras,
    consultasMovimientos: entorno.movimientos,
    conceptos: conceptosDeMovimientosDe(conceptosSembrados()),
    modulosDeOrigen: new CuentasPorPagarFijo(false),
    reglas: new ReglasDeLaCuenta({
      consultas: entorno.movimientos,
      politicaDeSobregiro: new PoliticaDeSobregiroFija(false),
      cargaInicial: CARGA_SIN_FECHA_DE_INICIO,
    }),
    correlativos: new CorrelativosEnMemoria(),
    aprobaciones: new PuertaDeAprobacion(entorno.aprobaciones),
    terceros: terceroDePrueba(),
    aprobadores,
  });
});

const base = { fecha: '2026-02-01', referencia: null, observaciones: null };
const cheque = (cambios: Record<string, unknown> = {}) =>
  ({
    ...base,
    tipo: 'cheque',
    chequeraId: entorno.chequeraId,
    monto: '100.00',
    beneficiario: 'Juan Pérez',
    conceptoId: CONCEPTO_GENERAL,
    noNegociable: true,
    paraAbonoEnCuenta: false,
    ...cambios,
  }) as Parameters<SolicitarMovimiento['ejecutar']>[1];
const notaDeDebito = (cambios: Record<string, unknown> = {}) =>
  ({
    ...base,
    tipo: 'nota_de_debito',
    cuentaBancariaId: CUENTA,
    monto: '100.00',
    beneficiario: 'Juan Pérez',
    conceptoId: CONCEPTO_GENERAL,
    ...cambios,
  }) as Parameters<SolicitarMovimiento['ejecutar']>[1];
const transferencia = (cambios: Record<string, unknown> = {}) =>
  ({
    ...base,
    tipo: 'transferencia',
    cuentaOrigenId: CUENTA,
    cuentaDestinoId: OTRA_CUENTA,
    monto: '100.00',
    ...cambios,
  }) as Parameters<SolicitarMovimiento['ejecutar']>[1];

describe('solicitar un cheque', () => {
  it('nace «solicitada», con su número, el nivel y la suma congelados, y no crea ningún movimiento', async () => {
    const creada = await solicitar.ejecutar(operador, cheque());

    expect(creada).toMatchObject({
      tipo: 'cheque',
      estado: 'solicitada',
      numero: 1,
      cuentaBancariaId: CUENTA,
      chequeraId: entorno.chequeraId,
      aprobacionesRequeridas: 1,
      acumuladoAlSolicitar: '100.00',
      movimientoId: null,
    });
    expect(await entorno.movimientos.saldoDe(CUENTA)).toBe('1000.00');
  });

  it('las solicitudes se numeran en orden', async () => {
    await solicitar.ejecutar(operador, cheque());

    expect((await solicitar.ejecutar(operador, cheque())).numero).toBe(2);
  });

  it('lo ya pagado o pedido al mismo beneficiario sube el nivel y queda dicho en la solicitud', async () => {
    entorno.aprobaciones.acumulado.centavos = 45_000;

    const creada = await solicitar.ejecutar(operador, cheque({ monto: '60.00' }));

    expect(creada).toMatchObject({ aprobacionesRequeridas: 2, acumuladoAlSolicitar: '510.00', monto: '60.00' });
  });

  it('lo que se puede emitir directo no se solicita', async () => {
    await expect(solicitar.ejecutar(operador, cheque({ monto: '99.99' }))).rejects.toBeInstanceOf(NoRequiereAprobacion);
  });

  it('una chequera que no existe no se puede usar', async () => {
    await expect(
      solicitar.ejecutar(operador, cheque({ chequeraId: '00000000-0000-4000-8000-0000000000ff' })),
    ).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('una cuenta inactiva no recibe solicitudes', async () => {
    entorno.movimientos.cuentasInactivas.add(CUENTA);

    await expect(solicitar.ejecutar(operador, cheque())).rejects.toBeInstanceOf(CuentaBancariaInactiva);
  });
});

describe('solicitar una nota de débito', () => {
  it('guarda el concepto y el beneficiario recortado, sin chequera', async () => {
    const creada = await solicitar.ejecutar(operador, notaDeDebito({ beneficiario: ' Juan Pérez ' }));

    expect(creada).toMatchObject({
      tipo: 'nota_de_debito',
      beneficiario: 'Juan Pérez',
      conceptoId: CONCEPTO_GENERAL,
      chequeraId: null,
      noNegociable: false,
    });
  });

  it('con un concepto que no pide aprobación (cargo del banco) no se solicita', async () => {
    await expect(
      solicitar.ejecutar(operador, notaDeDebito({ conceptoId: CONCEPTO_DE_CARGO_DEL_BANCO })),
    ).rejects.toBeInstanceOf(NoRequiereAprobacion);
  });

  it('el concepto debe servir para débitos', async () => {
    await expect(
      solicitar.ejecutar(operador, notaDeDebito({ conceptoId: CONCEPTO_DE_CREDITO })),
    ).rejects.toBeInstanceOf(ConceptoIncompatible);
  });
});

describe('solicitar una transferencia', () => {
  it('guarda el origen y el destino, sin beneficiario ni concepto', async () => {
    const creada = await solicitar.ejecutar(operador, transferencia({ monto: '500.00' }));

    expect(creada).toMatchObject({
      tipo: 'transferencia',
      cuentaBancariaId: CUENTA,
      cuentaDestinoId: OTRA_CUENTA,
      beneficiario: null,
      conceptoId: null,
      aprobacionesRequeridas: 2,
    });
  });

  it('el destino debe ser otra cuenta', async () => {
    await expect(solicitar.ejecutar(operador, transferencia({ cuentaDestinoId: CUENTA }))).rejects.toBeInstanceOf(
      TransferenciaALaMismaCuenta,
    );
  });

  it('entre monedas distintas no se solicita: no se podría ejecutar sin lo que entra al destino', async () => {
    entorno.movimientos.monedas.set(OTRA_CUENTA, 'USD');

    await expect(solicitar.ejecutar(operador, transferencia())).rejects.toBeInstanceOf(
      TransferenciaEntreMonedasNoSeSolicita,
    );
  });

  it('con la aprobación de transferencias apagada no se solicita', async () => {
    entorno.aprobaciones.politica.cambiar({ transferencias: false });

    await expect(solicitar.ejecutar(operador, transferencia())).rejects.toBeInstanceOf(NoRequiereAprobacion);
  });
});
