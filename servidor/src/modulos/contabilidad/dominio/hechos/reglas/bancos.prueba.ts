import { describe, expect, it } from 'vitest';
import { HechoIncompleto, VersionNoSoportada } from '../errores-de-hechos.js';
import type { ContextoDeReglas, EventoParaRegla, LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeMovimientoAnulado, ReglaDeMovimientoEliminado, ReglaDeTransferenciaAnulada } from './bancos-bajas.js';
import {
  ReglaDeMovimientoCorregido,
  ReglaDeMovimientoReclasificado,
  ReglaDeMovimientoRegistrado,
} from './bancos-movimientos.js';
import { ReglaDeTransferenciaRegistrada } from './bancos-transferencias.js';

const CONTEXTO = { fechaDeInicio: '2026-01-01', aperturaArmadaEn: null } as ContextoDeReglas;

const evento = (nombre: string, datos: object, version = 1): EventoParaRegla => ({
  id: 'evento-1',
  nombre,
  version,
  datos,
  ocurridoEn: new Date('2026-05-04T12:00:00Z'),
});

function lineasDe(plan: PlanDeHecho): LineaPlanificada[] {
  if (plan.tipo !== 'partida' && plan.tipo !== 'correccion') throw new Error('Se esperaba una partida.');
  return plan.partida.lineas;
}

const concepto = (montoCentavos: number, cambios: Record<string, unknown> = {}) => ({
  conceptoId: 'concepto-1',
  claveDeSistema: null,
  actividadDeFlujo: 'operacion',
  admiteFactura: false,
  montoCentavos,
  ...cambios,
});

const nota = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  movimientoId: 'mov-1',
  cuentaBancariaId: 'banco-1',
  tipo: 'debito',
  fecha: '2026-05-10',
  montoCentavos: 10_000,
  conceptos: [concepto(10_000)],
  marcadoParaCuentasPorPagar: false,
  interesBrutoCentavos: null,
  isrRetenidoCentavos: null,
  beneficiario: null,
  numero: 5,
  chequeId: null,
  transferenciaId: null,
  ...cambios,
});

const planearNota = (cambios?: Record<string, unknown>) =>
  new ReglaDeMovimientoRegistrado().planear(evento('bancos.movimiento_registrado', nota(cambios)), CONTEXTO);

describe('movimientos registrados', () => {
  it('una nota de débito sale del banco contra su concepto, el día de la nota', () => {
    const plan = planearNota();

    expect(plan).toMatchObject({
      tipo: 'partida',
      partida: { fechaDelHecho: '2026-05-10', glosa: 'Nota de débito 5', origen: { documentoId: 'mov-1' } },
    });
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuenta_bancaria', llave: 'banco-1', cuentaBancariaId: 'banco-1', haber: 10_000 },
      { rol: 'concepto_bancario', llave: 'concepto-1', debe: 10_000 },
    ]);
  });

  it('una nota de crédito entra al banco contra su concepto', () => {
    expect(lineasDe(planearNota({ tipo: 'credito' }))).toMatchObject([
      { rol: 'cuenta_bancaria', debe: 10_000 },
      { rol: 'concepto_bancario', haber: 10_000 },
    ]);
  });

  it('un cheque lleva el número y el beneficiario en la glosa', () => {
    const plan = planearNota({ tipo: 'cheque', numero: 1045, beneficiario: 'Ferretería X' });

    expect(plan).toMatchObject({ partida: { glosa: 'Cheque 1045 a Ferretería X' } });
  });

  it('con desglose, cada concepto lleva su parte', () => {
    const plan = planearNota({ conceptos: [concepto(6_000), concepto(4_000, { conceptoId: 'concepto-2' })] });

    expect(lineasDe(plan).slice(1)).toMatchObject([
      { llave: 'concepto-1', debe: 6_000 },
      { llave: 'concepto-2', debe: 4_000 },
    ]);
  });

  it('los intereses: neto al banco, el ISR retenido como gasto y el ingreso por el bruto (E-3)', () => {
    const plan = planearNota({
      tipo: 'credito',
      montoCentavos: 9_000,
      conceptos: [concepto(9_000)],
      interesBrutoCentavos: 10_000,
      isrRetenidoCentavos: 1_000,
    });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuenta_bancaria', debe: 9_000 },
      { rol: 'isr_sobre_intereses', debe: 1_000 },
      { rol: 'concepto_bancario', llave: 'concepto-1', haber: 10_000 },
    ]);
  });

  it('intereses sin ISR retenido van como un crédito común', () => {
    const plan = planearNota({ tipo: 'credito', interesBrutoCentavos: 10_000, isrRetenidoCentavos: 0 });

    expect(lineasDe(plan).map((linea) => linea.rol)).toEqual(['cuenta_bancaria', 'concepto_bancario']);
  });

  it('una nota marcada para Cuentas por pagar espera en pagos por aplicar', () => {
    const plan = planearNota({
      conceptos: [concepto(10_000, { claveDeSistema: 'pago_a_proveedor' })],
      marcadoParaCuentasPorPagar: true,
    });

    expect(lineasDe(plan)[1]).toMatchObject({ rol: 'pagos_por_aplicar', debe: 10_000 });
  });

  it('el concepto de pago a proveedores sin marca es un concepto común', () => {
    const plan = planearNota({ conceptos: [concepto(10_000, { claveDeSistema: 'pago_a_proveedor' })] });

    expect(lineasDe(plan)[1]).toMatchObject({ rol: 'concepto_bancario' });
  });

  it('sin conceptos es un evento incompleto', () => {
    expect(() => planearNota({ conceptos: [] })).toThrow(HechoIncompleto);
  });

  it('una versión que no conoce es un error', () => {
    const plan = () =>
      new ReglaDeMovimientoRegistrado().planear(evento('bancos.movimiento_registrado', nota(), 2), CONTEXTO);

    expect(plan).toThrow(VersionNoSoportada);
  });
});

describe('transferencias', () => {
  const datos = {
    empresaId: 'e',
    transferenciaId: 'trf-1',
    numero: 3,
    fecha: '2026-05-11',
    montoCentavos: 50_000,
    origen: { cuentaBancariaId: 'banco-1', movimientoId: 'm1', concepto: concepto(50_000) },
    destino: { cuentaBancariaId: 'banco-2', movimientoId: 'm2', concepto: concepto(50_000) },
  };

  it('entra a la cuenta de destino y sale de la de origen, con la transferencia como origen', () => {
    const plan = new ReglaDeTransferenciaRegistrada().planear(evento('bancos.transferencia_registrada', datos));

    expect(plan).toMatchObject({ partida: { origen: { modulo: 'bancos.transferencias', documentoId: 'trf-1' } } });
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuenta_bancaria', llave: 'banco-2', debe: 50_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', haber: 50_000 },
    ]);
  });

  it('anularla con inverso la reversa; la eliminación de cada nota cancela la de la transferencia', () => {
    const anulada = new ReglaDeTransferenciaAnulada().planear(
      evento('bancos.transferencia_anulada', { transferenciaId: 'trf-1', forma: 'con_inverso', fecha: '2026-06-01' }),
    );
    const eliminada = new ReglaDeMovimientoEliminado().planear(
      evento('bancos.movimiento_eliminado', {
        movimientoId: 'm1',
        causa: 'transferencia_eliminada',
        transferenciaId: 'trf-1',
        fechaOriginal: '2026-05-11',
      }),
    );

    expect(anulada).toMatchObject({
      cancelacion: {
        origen: { documentoId: 'trf-1' },
        cancelacion: { forma: 'reversar' },
        fechaDelHecho: '2026-06-01',
      },
    });
    expect(eliminada).toMatchObject({
      cancelacion: { origen: { documentoId: 'trf-1' }, cancelacion: { forma: 'cancelar', sinVeto: false } },
    });
  });
});

describe('anular y eliminar movimientos', () => {
  const anular = (forma: string) =>
    new ReglaDeMovimientoAnulado().planear(
      evento('bancos.movimiento_anulado', { movimientoId: 'mov-1', forma, fecha: '2026-06-02' }),
    );

  it('sin inverso se cancela (con veto en un mes cerrado) y con inverso se reversa', () => {
    expect(anular('sin_inverso')).toMatchObject({
      cancelacion: { cancelacion: { forma: 'cancelar', sinVeto: false } },
    });
    expect(anular('con_inverso')).toMatchObject({ cancelacion: { cancelacion: { forma: 'reversar' } } });
  });

  it('eliminar o blanquear cancela la partida del movimiento, con su fecha original', () => {
    const plan = new ReglaDeMovimientoEliminado().planear(
      evento('bancos.movimiento_eliminado', {
        movimientoId: 'mov-1',
        causa: 'cheque_blanqueado',
        transferenciaId: null,
        fechaOriginal: '2026-05-10',
      }),
    );

    expect(plan).toMatchObject({
      cancelacion: { fechaDelHecho: '2026-05-10', origen: { modulo: 'bancos.movimientos', documentoId: 'mov-1' } },
    });
  });
});

describe('corregir', () => {
  const corregir = (antes: object, despues: object) =>
    new ReglaDeMovimientoCorregido().planear(
      evento('bancos.movimiento_corregido', { empresaId: 'e', movimientoId: 'mov-1', antes, despues }),
      CONTEXTO,
    );

  it('un cambio de monto o fecha deshace la partida anterior (sin veto) y arma la nueva', () => {
    const plan = corregir(nota(), nota({ fecha: '2026-05-20', montoCentavos: 12_000, conceptos: [concepto(12_000)] }));

    expect(plan).toMatchObject({
      tipo: 'correccion',
      cancelacion: { fechaDelHecho: '2026-05-20', cancelacion: { forma: 'cancelar', sinVeto: true } },
      partida: { fechaDelHecho: '2026-05-20' },
    });
    expect(lineasDe(plan)[0]).toMatchObject({ haber: 12_000 });
  });

  it('si lo contable no cambió (por ejemplo la referencia) no hay partida', () => {
    expect(corregir(nota(), nota({ beneficiario: 'Otro' }))).toMatchObject({ tipo: 'sin_partida' });
  });
});

describe('reclasificar', () => {
  const reclasificar = (cambios: Record<string, unknown>) =>
    new ReglaDeMovimientoReclasificado().planear(
      evento('bancos.movimiento_reclasificado', {
        empresaId: 'e',
        movimientoId: 'mov-1',
        cuentaBancariaId: 'banco-1',
        tipo: 'debito',
        fecha: '2026-06-05',
        fechaOriginal: '2026-05-10',
        montoCentavos: 10_000,
        conceptosAntes: [concepto(10_000)],
        conceptosDespues: [concepto(10_000, { conceptoId: 'concepto-2' })],
        marcadoAntes: false,
        marcadoDespues: false,
        revertido: false,
        ...cambios,
      }),
    );

  it('si el movimiento ya está revertido no hay partida', () => {
    expect(reclasificar({ revertido: true })).toMatchObject({ tipo: 'sin_partida', fechaDelHecho: '2026-06-05' });
  });

  it('de un débito: sale del concepto viejo y entra al nuevo, hoy, solo si cambian de cuenta', () => {
    const plan = reclasificar({});

    expect(plan).toMatchObject({ partida: { fechaDelHecho: '2026-06-05', soloSiCambiaDeCuenta: true } });
    expect(lineasDe(plan)).toMatchObject([
      { llave: 'concepto-1', haber: 10_000 },
      { llave: 'concepto-2', debe: 10_000 },
    ]);
  });

  it('de un crédito va al revés', () => {
    expect(lineasDe(reclasificar({ tipo: 'credito' }))).toMatchObject([
      { llave: 'concepto-1', debe: 10_000 },
      { llave: 'concepto-2', haber: 10_000 },
    ]);
  });

  it('marcar una nota la pasa de un gasto a pagos por aplicar', () => {
    const plan = reclasificar({
      conceptosDespues: [concepto(10_000, { claveDeSistema: 'pago_a_proveedor' })],
      marcadoDespues: true,
    });

    expect(lineasDe(plan)[1]).toMatchObject({ rol: 'pagos_por_aplicar', debe: 10_000 });
  });
});
