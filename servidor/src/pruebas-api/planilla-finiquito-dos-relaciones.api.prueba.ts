import type { ClienteApi } from './soporte/cliente-api.js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  FIN_DOS,
  FIN_UNO,
  MOTIVO,
  finiquitoCalculado,
  ordinaria,
  preparar,
  recibosDelFiniquito,
  retenidoDe,
  terminar,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';

/** PL-8f, octava revisión: dos relaciones de la misma persona en un finiquito comparten el saldo de sus descuentos. */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;

const FUENTE = 'Acuerdo de prueba finiquito dos relaciones';
const AMBAS = { desde: FIN_UNO, hasta: FIN_DOS };
let planillas: string[] = [];
let descuentos: string[] = [];

beforeAll(async () => {
  contabilidad = await preparar(entorno, { nombre: 'Finiquito doble', usuario: 'finiquitodoble', fuente: FUENTE });
  await terminar(contabilidad, FIN_DOS);
  await ordinaria(contabilidad, 1);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

afterEach(async () => {
  const { propietario } = contabilidad.cuenta;
  for (const id of planillas) {
    const anulada = await propietario.post(`${RUTA_DE_PLANILLAS}/${id}/anular`, { motivo: 'Cierre de la prueba' });
    if (anulada.estado !== 200) await propietario.delete(`${RUTA_DE_PLANILLAS}/${id}`);
  }
  for (const id of descuentos) {
    await anularParaCerrar(propietario, id);
  }
  planillas = [];
  descuentos = [];
});

async function anticipo(montoTotal: string) {
  const { cuenta, escenario } = contabilidad;
  const creado = await crearDescuento(cuenta.propietario, {
    trabajadorId: escenario.trabajadorId,
    clase: 'anticipo',
    forma: 'cuota',
    cuota: '10.00',
    montoTotal,
    fechaDeInicio: '2026-03-02',
    autorizacionEscrita: true,
  });
  descuentos.push(creado.id);
  return creado;
}

async function embargo(cambios: Record<string, unknown>) {
  const { cuenta, escenario } = contabilidad;
  const creado = await crearDescuento(
    cuenta.propietario,
    embargoDe(escenario, { clase: 'embargo_alimentos', enLaLiquidacion: 'hasta_el_limite', ...cambios }),
  );
  descuentos.push(creado.id);
  return creado;
}

async function calcular(rango = AMBAS): Promise<string> {
  const id = await finiquitoCalculado(contabilidad, rango);
  planillas.unshift(id);
  return id;
}

const aprobar = (id: string) => contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, MOTIVO);
const recibos = (id: string) => recibosDelFiniquito(contabilidad, id);

async function ajustar(planillaId: string, datos: { recibo: number; descuentoId: string; monto: string }) {
  const recibo = (await recibos(planillaId))[datos.recibo]!;
  const linea = recibo.lineas.find((l) => l.descuentoProgramadoId === datos.descuentoId)!;
  return contabilidad.cuenta.propietario.patch(
    `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${recibo.id}/lineas/${linea.id}`,
    { monto: datos.monto, motivo: 'Prueba de dos relaciones de la persona' },
  );
}

const saldoDe = async (id: string) =>
  Math.round(Number((await contabilidad.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo.saldo) * 100);

/** Debe menos Haber, en centavos, de las cuentas por cobrar a empleados para el trabajador. */
async function auxiliar(): Promise<number> {
  const { cuentas, escenario } = contabilidad;
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and l.tercero_id = $2 and p.estado = 'contabilizada'`,
    [cuentas.porCobrar, escenario.terceroId],
  );
  return Number(fila!.saldo);
}

describe('finiquito con dos relaciones de la misma persona', () => {
  it('un anticipo que cabe en el primer recibo no se cobra otra vez, y cada recibo tiene su número', async () => {
    const adeudo = await anticipo('50.00');

    const id = await calcular();

    const lista = await recibos(id);
    expect(retenidoDe(lista, adeudo.id)).toEqual([5_000, 0]);
    expect(new Set(lista.map(({ numero }) => numero)).size).toBe(2);
    await contabilidad.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
    expect((await recibos(id)).map(({ numero }) => numero)).toEqual(lista.map(({ numero }) => numero));
  });

  it('el saldo que no cupo se avisa en el último, y al aprobar la partida acredita las dos líneas', async () => {
    const adeudo = await anticipo('5000.00');
    const id = await calcular();
    const lista = await recibos(id);
    const [primero, segundo] = retenidoDe(lista, adeudo.id) as [number, number];
    const avisados = lista.map(({ avisos }) => avisos.some((a) => a.codigo === 'saldo_de_deuda_sin_cubrir'));
    expect(avisados).toEqual([false, true]);
    const antes = await auxiliar();

    const aprobada = await aprobar(id);

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(antes - (await auxiliar())).toBe(primero + segundo);
    expect(await saldoDe(adeudo.id)).toBe(500_000 - primero - segundo);
  });

  it('el saldo de un embargo y el monto ordenado se retienen una sola vez entre los dos', async () => {
    const conSaldo = await embargo({ montoTotal: '12.00' });
    const ordenado = await embargo({
      clase: 'embargo_comun',
      enLaLiquidacion: 'monto_ordenado',
      montoEnLaLiquidacion: '3.00',
      expediente: '01234-2026-00009',
    });

    const lista = await recibos(await calcular());

    expect(retenidoDe(lista, conSaldo.id).reduce((a, b) => a + b)).toBe(1_200);
    expect(retenidoDe(lista, ordenado.id).reduce((a, b) => a + b)).toBe(300);
  });

  it('el monto ordenado que ya tomó otro finiquito vigente no se vuelve a retener', async () => {
    const ordenado = await embargo({ enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: '7.00' });
    const uno = await calcular({ desde: FIN_UNO, hasta: FIN_UNO });
    expect(retenidoDe(await recibos(uno), ordenado.id)).toEqual([700]);
    expect((await aprobar(uno)).estado).toBe(200);

    const dos = await calcular({ desde: FIN_DOS, hasta: FIN_DOS });

    expect(retenidoDe(await recibos(dos), ordenado.id)).toEqual([0]);
  });

  it('ajustar el primero recalcula el segundo, y el tope del segundo es lo que dejó el primero', async () => {
    const adeudo = await anticipo('25.00');
    const id = await calcular();
    const antes = retenidoDe(await recibos(id), adeudo.id);

    const ajuste = await ajustar(id, { recibo: 0, descuentoId: adeudo.id, monto: '1.00' });

    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(200);
    const despues = retenidoDe(await recibos(id), adeudo.id);
    expect(despues[0]).toBe(100);
    expect(despues[1]).toBeGreaterThan(antes[1]!);
    expect(despues[0]! + despues[1]!).toBeLessThanOrEqual(2_500);
    const sobrado = await ajustar(id, { recibo: 1, descuentoId: adeudo.id, monto: '24.01' });
    expect(sobrado.estado).toBe(422);
    expect(sobrado.cuerpo.error.codigo).toBe('ajuste_sobre_el_saldo');
  });

  it('un embargo fijado a mano que entre los dos pasa del saldo bloquea la aprobación', async () => {
    const conSaldo = await embargo({ montoTotal: '12.00' });
    const id = await calcular();
    const [, segundo] = retenidoDe(await recibos(id), conSaldo.id) as [number, number];
    expect((await ajustar(id, { recibo: 0, descuentoId: conSaldo.id, monto: '1.00' })).estado).toBe(200);
    const nuevoSegundo = retenidoDe(await recibos(id), conSaldo.id)[1]!;
    expect(nuevoSegundo).toBeGreaterThan(segundo);
    const fijado = await ajustar(id, {
      recibo: 1,
      descuentoId: conSaldo.id,
      monto: (nuevoSegundo / 100 - 1).toFixed(2),
    });
    expect(fijado.estado, JSON.stringify(fijado.cuerpo)).toBe(200);
    expect((await ajustar(id, { recibo: 0, descuentoId: conSaldo.id, monto: '9.00' })).estado).toBe(200);

    const rechazada = await aprobar(id);

    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('descuento_sobre_el_saldo');
  });

  it('con «terminar», no termina el embargo mientras quede una relación terminada por liquidar', async () => {
    const clave = 'planilla.embargos.al_terminar_la_relacion';
    const { cuenta } = contabilidad;
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor: 'terminar' });
    const orden = await embargo({ montoTotal: '9000.00' });
    const id = await calcular({ desde: FIN_DOS, hasta: FIN_DOS });

    expect((await aprobar(id)).estado).toBe(200);

    const descuento = await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${orden.id}`);
    expect(descuento.cuerpo.estado).toBe('vigente');
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor: null });
  });
});

/**
 * Cierre de un caso: la deuda con el patrono pide la causa. La condonación que deja anular lo entregado se descarta,
 * porque si no la pagaría el finiquito del caso siguiente (§37.18).
 */
async function anularParaCerrar(cliente: ClienteApi, id: string) {
  const ruta = `${RUTA_DE_DESCUENTOS}/${id}/anular`;
  let respuesta = await cliente.post(ruta, { motivo: 'Cierre de la prueba' });
  if (respuesta.cuerpo.error?.codigo === 'causa_de_anulacion_obligatoria')
    respuesta = await cliente.post(ruta, { motivo: 'Cierre de la prueba', causa: 'registro_por_error' });
  await comoPropietario(
    `update planilla.novedades set estado = 'anulada' where planilla_id is null and origen = 'descuentos'
       and documento_de_origen_id in (select id from planilla.condonaciones where descuento_id = $1)`,
    [id],
  );
  return respuesta;
}
