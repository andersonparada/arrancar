import { describe, expect, it } from 'vitest';
import type { LineaDeEventoDePlanilla } from '../../../../core/contratos/planilla.contratos.js';
import { ANTES, anulado, base, contrariaDe, evento, FECHA, saldos } from './contrarias-de-planilla.soporte.js';

/** Las partidas de CT-ORI-p: qué carga y qué abona quitar lo de Planilla que la apertura ya traía. */

const pago = (forma: string, datos: object = {}) =>
  evento('planilla.pago_registrado', {
    ...{ ...base, pagoId: 'pg', forma, retiroId: 'ret', montoCentavos: 300_000, ...datos },
    recibos: [{ reciboId: 'r', trabajadorId: 't', terceroId: 'ter-1', montoCentavos: 300_000 }],
  });
const pagoAnulado = (anulacionEnBancos: string | null, cuando?: string) =>
  evento('planilla.pago_anulado', { ...anulado, pagoId: 'pg', forma: 'cheque', anulacionEnBancos }, cuando);
const deshecha = evento('planilla.entrega_de_pago_deshecha', {
  ...{ ...base, pagoId: 'pg', montoCentavos: 100_000 },
  recibos: [{ reciboId: 'r', trabajadorId: 't', terceroId: 'ter-1', montoCentavos: 100_000 }],
});

describe('anular un pago que la apertura ya incluía', () => {
  it('por banco: vuelve al banco y a sueldos por pagar, que puso el contador', async () => {
    const lineas = await saldos({ altas: [pago('cheque')], anulacion: pagoAnulado('con_inverso') });

    expect(lineas).toEqual([
      ['sueldos_por_pagar', -300_000],
      ['cuenta_bancaria', 300_000],
    ]);
  });

  it('con efectivo de un retiro vuelve al efectivo para planilla; sin banco, a la transitoria', async () => {
    const conRetiro = await saldos({ altas: [pago('efectivo')], anulacion: pagoAnulado(null) });
    const sinBanco = await contrariaDe({ altas: [pago('efectivo_sin_banco')], anulacion: pagoAnulado(null) });

    expect(conRetiro).toContainEqual(['efectivo_para_planilla', 300_000]);
    expect(sinBanco.at(-1)).toMatchObject({
      rol: 'apertura_por_regularizar',
      debe: 300_000,
      descripcion: expect.stringContaining('nunca salió y la caja se tomó por conteo'),
    });
  });

  it('con una entrega deshecha antes del inicio, solo lo que quedó pagado', async () => {
    const lineas = await saldos({ altas: [pago('efectivo_sin_banco'), deshecha], anulacion: pagoAnulado(null) });
    const neto = (rol: string) => lineas.filter(([uno]) => uno === rol).reduce((suma, [, m]) => suma + Number(m), 0);

    expect(neto('sueldos_por_pagar')).toBe(-200_000);
    expect(neto('apertura_por_regularizar')).toBe(200_000);
  });

  it('cheque sin inverso: después de armar toca el banco; antes de armar, la transitoria contra la puente', async () => {
    const despues = await saldos({ altas: [pago('cheque')], anulacion: pagoAnulado('sin_inverso') });
    const antes = await contrariaDe({ altas: [pago('cheque')], anulacion: pagoAnulado('sin_inverso', ANTES) });

    expect(despues).toContainEqual(['cuenta_bancaria', 300_000]);
    expect(antes.map(({ rol, debe, haber }) => [rol, debe - haber])).toEqual([
      ['sueldos_por_pagar', -300_000],
      ['apertura_por_regularizar', 300_000],
    ]);
    expect(antes[1]!.descripcion).toBe('Se salda contra Puente de apertura');
  });

  it('registrado tarde: antes de armar solo el banco contra la transitoria; después, la regla normal', async () => {
    const antes = await saldos({
      altas: [pago('cheque')],
      anulacion: pagoAnulado('con_inverso', ANTES),
      registradoTarde: true,
    });
    const despues = await saldos({
      altas: [pago('cheque')],
      anulacion: pagoAnulado('con_inverso'),
      registradoTarde: true,
    });

    expect(antes).toEqual([
      ['cuenta_bancaria', 300_000],
      ['apertura_por_regularizar', -300_000],
    ]);
    expect(despues).toContainEqual(['sueldos_por_pagar', -300_000]);
  });

  it('registrado tarde sin banco, o sin inverso: no hay nada que quitar', async () => {
    const enCaja = { altas: [pago('efectivo_sin_banco')], anulacion: pagoAnulado(null, ANTES), registradoTarde: true };
    const sinInverso = { altas: [pago('cheque')], anulacion: pagoAnulado('sin_inverso', ANTES), registradoTarde: true };

    expect(await contrariaDe(enCaja)).toEqual([]);
    expect(await contrariaDe(sinInverso)).toEqual([]);
  });
});

const linea = (cambios: Partial<LineaDeEventoDePlanilla>): LineaDeEventoDePlanilla => ({
  ...{ conceptoId: 'c-sueldo', tipo: 'ingreso', naturaleza: 'salario_ordinario', destino: 'administracion' },
  ...{ localidadId: 'loc-1', moduloDeRubro: null, montoCentavos: 0, trabajadorId: null, relacionId: null },
  ...{ terceroId: null, cotizaIgss: true, contraProvisionCentavos: 0, excesoCentavos: 0, claseDeDescuento: null },
  ...{ beneficiarioTerceroId: null, descripcion: null, reserva: null },
  ...cambios,
});

const politicas = {
  registraProvisiones: true,
  asientaVentajaEconomica: false,
  separaNoDeducibles: false,
  liberacionEnProduccion: 'recuperacion',
};

const reserva = { permiso: 'planilla.embargos.ver', referencia: 'Embargo 1' };

const planilla = evento('planilla.planilla_aprobada', {
  ...{ planillaId: 'p', numero: 1, anio: 2026, tipo: 'ordinaria', fechaDeDevengo: FECHA },
  ...{ mesDeSeguridadSocial: '2026-01-01', relacionesLiquidadas: [], liberaciones: [], politicas, totales: {} },
  netos: [{ terceroId: 'ter-1', netoCentavos: 300_000 }],
  lineas: [
    linea({ montoCentavos: 425_000 }),
    linea({
      ...{ tipo: 'descuento', naturaleza: 'descuento_judicial', claseDeDescuento: 'embargo_comun' },
      ...{ montoCentavos: 30_000, beneficiarioTerceroId: 'ter-juzgado', descripcion: 'Retención judicial', reserva },
    }),
    linea({ tipo: 'provision', naturaleza: 'provision_aguinaldo', montoCentavos: 33_333 }),
  ],
});
const planillaAnulada = (cuando?: string) =>
  evento('planilla.planilla_anulada', { ...anulado, planillaId: 'p' }, cuando);

describe('anular una planilla que la apertura ya incluía', () => {
  it('después de armar, las cuentas del contador y las provisiones van a su cuenta', async () => {
    const lineas = await contrariaDe({ altas: [planilla], anulacion: planillaAnulada() });
    const cuentas = lineas.map(({ rol }) => rol);

    expect(cuentas).toEqual(
      expect.arrayContaining(['sueldos_por_pagar', 'retenciones_a_terceros_por_pagar', 'provision_aguinaldo']),
    );
    expect(lineas.find(({ rol }) => rol === 'retenciones_a_terceros_por_pagar')).toMatchObject({
      debe: 30_000,
      terceroId: 'ter-juzgado',
      descripcion: 'Retención judicial',
      reserva,
    });
    expect(cuentas).not.toContain('planilla_administracion');
  });

  it('antes de armar, la apertura ya no trae las provisiones: van a la transitoria contra la puente', async () => {
    const lineas = await contrariaDe({ altas: [planilla], anulacion: planillaAnulada(ANTES) });

    expect(lineas.map(({ rol }) => rol)).not.toContain('provision_aguinaldo');
    expect(lineas).toContainEqual(
      expect.objectContaining({
        rol: 'apertura_por_regularizar',
        debe: 33_333,
        descripcion: 'Se salda contra Puente de apertura',
      }),
    );
  });

  it('registrada tarde y anulada antes de armar no deja nada', async () => {
    const caso = { altas: [planilla], anulacion: planillaAnulada(ANTES), registradoTarde: true };

    expect(await contrariaDe(caso)).toEqual([]);
  });
});
