import { describe, expect, it } from 'vitest';
import type { ContextoDeReglas, EventoParaRegla, LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDePagoAnulado, ReglaDePagoRegistrado } from './cuentas-por-pagar-pagos.js';

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  id: 'evento-1',
  nombre,
  version: 1,
  datos,
  ocurridoEn: new Date('2026-05-04T12:00:00Z'),
});

function lineasDe(plan: PlanDeHecho): LineaPlanificada[] {
  if (plan.tipo !== 'partida') throw new Error('Se esperaba una partida.');
  return plan.partida.lineas;
}

const pago = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  pagoId: 'pago-1',
  numero: 7,
  proveedorId: 'prov-1',
  forma: 'cheque',
  fecha: '2026-05-10',
  montoCentavos: 50_000,
  montoEnQuetzalesCentavos: 50_000,
  cuentaBancariaId: 'banco-1',
  efecto: 'banco',
  aplicaciones: [],
  ...cambios,
});

const CONTEXTO = { fechaDeInicio: '2026-05-01' } as ContextoDeReglas;

const planearPago = (cambios?: Record<string, unknown>) =>
  new ReglaDePagoRegistrado().planear(evento('cuentas-por-pagar.pago_registrado', pago(cambios)), CONTEXTO);

describe('un cheque de apertura y la transitoria (V-1, V-4)', () => {
  const delCheque = { forma: 'cheque_de_apertura' };
  const alBanco = [{ rol: 'proveedores' }, { rol: 'cuenta_bancaria', haber: 50_000 }];
  const aLaTransitoria = [{ rol: 'proveedores' }, { rol: 'apertura_por_regularizar', haber: 50_000 }];

  it('anterior al inicio lleva el banco y, si llega con la apertura armada, la transitoria', () => {
    const plan = planearPago({ ...delCheque, fecha: '2026-04-20' });

    expect(lineasDe(plan)).toMatchObject(alBanco);
    expect(plan).toMatchObject({ partida: { lineasSiLlegaTarde: aLaTransitoria } });
  });

  it('desde el inicio sale del banco la primera vez y de la transitoria si se vuelve a ligar', () => {
    expect(lineasDe(planearPago(delCheque))).toMatchObject(alBanco);
    expect(lineasDe(planearPago({ ...delCheque, chequeYaDesligado: true }))).toMatchObject(aLaTransitoria);
  });

  it.each([
    [
      { anulacionEnBancos: null, efecto: 'banco' },
      { forma: 'reversar', ajustes: { bancoALaTransitoria: true } },
    ],
    [{ anulacionEnBancos: null, efecto: 'efectivo' }, { forma: 'reversar' }],
    [{ anulacionEnBancos: 'sin_inverso', efecto: 'banco' }, { forma: 'cancelar' }],
  ])('al anular %j se deshace así', (datos, cancelacion) => {
    const plan = new ReglaDePagoAnulado().planear(evento('cuentas-por-pagar.pago_anulado', pago(datos)));

    expect(plan).toMatchObject({ cancelacion: { cancelacion } });
  });
});
