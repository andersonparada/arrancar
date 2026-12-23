/** PL-8d (§37.19, 8): el finiquito con novedades de condonación y reintegro y con descuentos programados, hasta Contabilidad. */
import { beforeAll, describe, expect, it } from 'vitest';
import { partidasDelOrigen, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  ajustarLinea,
  finiquitoCalculado,
  montoDelDescuento,
  montosDe,
  partidaDe,
  prepararFiniquitoContable,
  reciboDe,
  type FiniquitoContable,
} from './planilla-pl8d-finiquito-contable.soporte.js';
import {
  aprobar,
  calcularYAprobar,
  diaDe,
  escenarioNuevo,
  fechasDe,
  novedadesDe,
  ordinariaAprobada,
  terminar,
} from './planilla-pl8d-terminar.soporte.js';

const entorno = usarEntornoApi();
let contexto: FiniquitoContable;

beforeAll(async () => {
  contexto = await prepararFiniquitoContable(entorno, 'finiquitocontable');
});

/** El último día de la semana 1: con las semanas 0 y 1 aprobadas, el finiquito ya se puede crear. */
const FIN = diaDe(1, 6);
const MOTIVO = 'Motivo de la prueba del finiquito';

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await contexto.cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

const anticipoDe = (escenario: EscenarioDePlanilla, cambios: Record<string, unknown> = {}) =>
  prestamoDe(escenario, {
    clase: 'anticipo',
    cuota: '200.00',
    montoTotal: '1000.00',
    autorizacionEscrita: false,
    ...cambios,
  });

async function conSemanasAprobadas(): Promise<EscenarioDePlanilla> {
  const escenario = await escenarioNuevo(contexto);
  await ordinariaAprobada(contexto, escenario, 0);
  await ordinariaAprobada(contexto, escenario, 1);
  return escenario;
}

describe('b) un finiquito cuya única línea es el reintegro', () => {
  it('carga el rol de origen contra sueldos por pagar, sin gasto, IGSS ni ISR', async () => {
    const escenario = await escenarioNuevo(contexto);
    const { id } = await crearDescuento(contexto.cuenta.propietario, prestamoDe(escenario, { cuota: '40.00' }));
    await ordinariaAprobada(contexto, escenario, 0);
    await ordinariaAprobada(contexto, escenario, 1);
    await pedir(`${RUTA_DE_DESCUENTOS}/${id}/reintegros`, { monto: '20.00', motivo: MOTIVO });
    const planillaId = await finiquitoCalculado(contexto, escenario, { fin: FIN });
    await soloElReintegro(planillaId);

    await aprobar(contexto, planillaId);

    const { cuentas } = contexto.contabilidad;
    expect(await partidaDe(planillaId)).toEqual(
      expect.arrayContaining([
        { cuenta: cuentas.retenciones, debe: '20.00', haber: '0.00' },
        { cuenta: cuentas.sueldos, debe: '0.00', haber: '20.00' },
      ]),
    );
    const partida = await partidaDe(planillaId);
    const sinMovimiento = [contexto.cuotasLaborales, cuentas.cuotas, cuentas.isr, contexto.asumida];
    expect(partida.filter(({ cuenta }) => sinMovimiento.includes(cuenta))).toEqual([]);
    expect(partida.filter(({ cuenta, debe }) => cuenta === cuentas.gasto && debe !== '0.00')).toEqual([]);
  });
});

/** Deja en cero las prestaciones del finiquito: su único pago es el reintegro. */
async function soloElReintegro(planillaId: string): Promise<void> {
  const prestaciones = ['aguinaldo', 'bono_14', 'vacaciones_compensadas'];
  for (const naturaleza of prestaciones) {
    const recibo = await reciboDe(contexto, planillaId);
    const linea = recibo.lineas.find((una) => una.naturaleza === naturaleza);
    if (linea) await ajustarLinea(contexto, { planillaId, lineaId: linea.id, monto: '0.00' });
  }
}

describe('j) una condonación pendiente al terminar', () => {
  it('deja el saldo del trabajador en Q0 con una sola partida', async () => {
    const { porCobrar } = contexto.contabilidad.cuentas;
    const escenario = await conSemanasAprobadas();
    const antes = await saldoDeLaCuenta(porCobrar);
    const { id } = await crearDescuento(contexto.cuenta.propietario, anticipoDe(escenario));
    await pedir(`${RUTA_DE_DESCUENTOS}/${id}/terminar`, { motivo: MOTIVO });

    const planillaId = await finiquitoCalculado(contexto, escenario, { fin: FIN });
    await aprobar(contexto, planillaId);

    // El saldo cargado ya está en la apertura (aquí no hay): el finiquito lo abona.
    expect(await saldoDeLaCuenta(porCobrar)).toBe(antes - 100_000);
    expect(await partidasDelOrigen('planilla.planillas', planillaId)).toBe(1);
  });
});

describe('h) con el finiquito apagado y sin relación nueva', () => {
  it('avisa, y la complementaria la toma una vez con una sola partida', async () => {
    const clave = 'planilla.finiquito.habilitado';
    const escenario = await escenarioNuevo(contexto);
    await ordinariaAprobada(contexto, escenario, 0);
    const ultima = await ordinariaAprobada(contexto, escenario, 1);
    const { id } = await crearDescuento(contexto.cuenta.propietario, anticipoDe(escenario));
    await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, { clave, valor: false });
    try {
      await pedir(`${RUTA_DE_DESCUENTOS}/${id}/terminar`, { motivo: MOTIVO });
      const { avisosDeLaTerminacion } = await terminar(contexto, escenario, FIN);
      const complementaria = await pedir(`${RUTA_DE_PLANILLAS}/${ultima}/complementaria`, {});
      await calcularYAprobar(contexto, complementaria.id);

      expect(avisosDeLaTerminacion).toContain('descuentos_pendientes_al_terminar');
      expect(await fechasDe(escenario.trabajadorId)).toEqual([FIN]);
      expect((await novedadesDe(escenario.trabajadorId)).map(({ planilla }) => planilla)).toEqual([
        complementaria.id,
        complementaria.id,
      ]);
      expect(await partidasDelOrigen('planilla.planillas', complementaria.id)).toBe(1);
    } finally {
      await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, { clave, valor: true });
    }
  });
});

/** Anticipo de Q1,000 con abono de Q200 y condonación de Q300, reintegro de Q100 de otro descuento y un embargo. */
async function anticipoReintegroYEmbargo() {
  const escenario = await escenarioNuevo(contexto);
  const { propietario } = contexto.cuenta;
  const otro = await crearDescuento(propietario, prestamoDe(escenario, { cuota: '100.00', montoTotal: '500.00' }));
  await ordinariaAprobada(contexto, escenario, 0);
  await ordinariaAprobada(contexto, escenario, 1);
  await pedir(`${RUTA_DE_DESCUENTOS}/${otro.id}/reintegros`, { monto: '100.00', motivo: MOTIVO });
  await pedir(`${RUTA_DE_DESCUENTOS}/${otro.id}/terminar`, { motivo: MOTIVO, causa: 'pagado_por_fuera' });
  const antes = await saldoDeLaCuenta(contexto.contabilidad.cuentas.porCobrar);
  const anticipo = await crearDescuento(propietario, anticipoDe(escenario));
  const abono = { monto: '200.00', cuentaBancariaId: contexto.contabilidad.cuentaBancariaId, motivo: MOTIVO };
  await pedir(`${RUTA_DE_DESCUENTOS}/${anticipo.id}/abonos`, abono);
  const condonado = await propietario.put(`${RUTA_DE_DESCUENTOS}/${anticipo.id}`, {
    ...anticipoDe(escenario, { cuota: '140.00', montoTotal: '700.00' }),
    motivo: MOTIVO,
  });
  expect(condonado.estado, JSON.stringify(condonado.cuerpo)).toBe(200);
  const embargo = await crearDescuento(
    propietario,
    embargoDe(escenario, { cuota: '9000.00', enLaLiquidacion: 'hasta_el_limite' }),
  );
  return { escenario, antes, anticipoId: anticipo.id, embargoId: embargo.id };
}

/** El embargo común toma el 35 % de lo salarial (vacaciones y bono), sin que el par ni el reintegro cuenten. */
const embargoEsperado = (salarial: string[]) =>
  (salarial.reduce((suma, monto) => suma + Math.round(Number(monto) * 100), 0) * 0.35) / 100;

/** Debe menos Haber por cuenta de todas las partidas del origen, en centavos: la anulada con su reversa queda en cero. */
async function netoPorCuenta(planillaId: string): Promise<Record<string, number>> {
  const neto: Record<string, number> = {};
  for (const { cuenta, debe, haber } of await partidaDe(planillaId)) {
    neto[cuenta] = (neto[cuenta] ?? 0) + Math.round((Number(debe) - Number(haber)) * 100);
  }
  return neto;
}

describe('un finiquito con anticipo, abono, condonación, reintegro y embargo', () => {
  it('el anticipo toma su saldo, el reintegro sale completo y el auxiliar queda en Q0; anularlo lo deja todo como antes', async () => {
    const clave = 'planilla.embargos.al_terminar_la_relacion';
    await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, { clave, valor: 'terminar' });
    const { porCobrar } = contexto.contabilidad.cuentas;
    const caso = await anticipoReintegroYEmbargo();
    const planillaId = await finiquitoCalculado(contexto, caso.escenario, { fin: FIN, conBono: '2000.00' });

    const recibo = await reciboDe(contexto, planillaId);
    expect(montoDelDescuento(recibo, caso.anticipoId)).toBe('500.00');
    expect(montosDe(recibo, 'reintegro_de_descuento')).toEqual(['100.00']);
    expect(montosDe(recibo, 'condonacion_aplicada')).toEqual(['300.00']);
    const salarial = [...montosDe(recibo, 'vacaciones_compensadas'), ...montosDe(recibo, 'bonificacion_voluntaria')];
    expect(Number(montoDelDescuento(recibo, caso.embargoId))).toBeCloseTo(embargoEsperado(salarial), 1);
    await aprobar(contexto, planillaId);
    // El saldo cargado ya está en la apertura (aquí no hay): abono, finiquito y condonación lo abonan entero.
    expect(await saldoDeLaCuenta(porCobrar)).toBe(caso.antes - 100_000);

    const anulada = await contexto.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: MOTIVO });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(Object.values(await netoPorCuenta(planillaId)).filter((neto) => neto !== 0)).toEqual([]);
    expect((await novedadesDe(caso.escenario.trabajadorId)).map(({ planilla }) => planilla)).toEqual([
      null,
      null,
      null,
    ]);
    expect(await saldoDeLaCuenta(porCobrar)).toBe(caso.antes - 20_000);
    const anticipo = await contexto.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${caso.anticipoId}`);
    expect(anticipo.cuerpo).toMatchObject({ estado: 'vigente', saldo: '500.00' });
    const embargo = await contexto.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${caso.embargoId}`);
    expect(embargo.cuerpo.estado).toBe('vigente');
    await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, { clave, valor: 'conservar' });
  });

  it('con la línea del anticipo ajustada a mano y un vale del período con saldo, rigen las mismas reglas', async () => {
    const clave = 'planilla.anticipos.vales_del_periodo';
    await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, { clave, valor: true });
    const caso = await anticipoReintegroYEmbargo();
    const vale = await crearDescuento(
      contexto.cuenta.propietario,
      anticipoDe(caso.escenario, { forma: 'vale_del_periodo', cuota: null, montoTotal: '150.00' }),
    );
    const planillaId = await finiquitoCalculado(contexto, caso.escenario, { fin: FIN, conBono: '2000.00' });
    const inicial = await reciboDe(contexto, planillaId);
    const linea = inicial.lineas.find((una) => una.descuentoProgramadoId === caso.anticipoId)!;

    await ajustarLinea(contexto, { planillaId, lineaId: linea.id, monto: '400.00' });

    const recibo = await reciboDe(contexto, planillaId);
    expect(montoDelDescuento(recibo, caso.anticipoId)).toBe('400.00');
    expect(montoDelDescuento(recibo, vale.id)).toBe('150.00');
    expect(montosDe(recibo, 'reintegro_de_descuento')).toEqual(['100.00']);
    expect(montoDelDescuento(recibo, caso.embargoId)).toBe(montoDelDescuento(inicial, caso.embargoId));
    await aprobar(contexto, planillaId);
  });
});
