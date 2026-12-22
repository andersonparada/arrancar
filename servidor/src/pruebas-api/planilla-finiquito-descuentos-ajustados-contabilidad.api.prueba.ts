import type { ClienteApi } from './soporte/cliente-api.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { crearDescuento } from './planilla-descuentos.soporte.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';

/**
 * PL-8f, séptima revisión (2026-12-21), el cuadre con la partida: al aprobar un finiquito, el crédito a las cuentas por cobrar
 * a empleados es lo aplicado en la línea del anticipo (no el saldo ni lo ajustado), y el auxiliar del trabajador queda igual
 * al saldo de `descuentos_programados`.
 */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito contable';

interface LineaDelRecibo {
  id: string;
  monto: string;
  montoAjustado: string | null;
  pendienteNoDescontado: string;
  descuentoProgramadoId: string | null;
}
interface ReciboDelFiniquito {
  id: string;
  lineas: LineaDelRecibo[];
}

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  contabilidad = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Finiquito contable',
    usuario: 'finiquitocontable',
  });
  const { cuenta, enlazar } = contabilidad;
  const caja = await crearCuentaDeDetalle(cuenta.propietario, { codigo: '1.8', nombre: 'Caja de planilla' });
  await enlazar('caja_general_de_planilla', null, caja);
  await terminarYAprobarLaOrdinaria();
});

async function terminarYAprobarLaOrdinaria(): Promise<void> {
  const { cuenta, escenario, aprobador } = contabilidad;
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: FIN,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  const novedades = fechas.map((fecha) => novedadDeDias(escenario, fecha));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

/** Debe menos Haber, en centavos, de las cuentas por cobrar a empleados para el trabajador. */
async function saldoDelAuxiliar(): Promise<number> {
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

/** Un finiquito calculado con un anticipo de Q5,000 y la línea de ese anticipo. */
async function finiquitoConAnticipo() {
  const { cuenta, escenario } = contabilidad;
  const anticipo = await crearDescuento(cuenta.propietario, {
    trabajadorId: escenario.trabajadorId,
    clase: 'anticipo',
    forma: 'cuota',
    cuota: '10.00',
    montoTotal: '5000.00',
    fechaDeInicio: '2026-03-02',
    autorizacionEscrita: true,
  });
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  return { anticipo, planillaId: creada.cuerpo.id as string };
}

const reciboDe = async (planillaId: string): Promise<ReciboDelFiniquito> =>
  (await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo[0];

const delAnticipo = (recibo: ReciboDelFiniquito, id: string) =>
  recibo.lineas.find((linea) => linea.descuentoProgramadoId === id)!;

async function ajustar(datos: { planillaId: string; monto: string; anticipoId: string }): Promise<LineaDelRecibo> {
  const recibo = await reciboDe(datos.planillaId);
  const linea = delAnticipo(recibo, datos.anticipoId);
  const respuesta = await contabilidad.cuenta.propietario.patch(
    `${RUTA_DE_PLANILLAS}/${datos.planillaId}/recibos/${recibo.id}/lineas/${linea.id}`,
    { monto: datos.monto, motivo: 'Prueba del cuadre contable del finiquito' },
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return delAnticipo(respuesta.cuerpo as ReciboDelFiniquito, datos.anticipoId);
}

/**
 * Aprueba el finiquito y devuelve lo que bajó el auxiliar del trabajador y lo que quedó de este anticipo, en centavos
 * (los anticipos de otras pruebas del mismo trabajador siguen en el auxiliar).
 */
async function aprobarYMedir(datos: {
  planillaId: string;
  anticipoId: string;
}): Promise<{ credito: number; auxiliar: number }> {
  const { planillaId, anticipoId } = datos;
  const antes = await saldoDelAuxiliar();
  const ajeno = antes - (await saldoDelDescuento(anticipoId));
  const aprobada = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  const despues = await saldoDelAuxiliar();
  return { credito: antes - despues, auxiliar: despues - ajeno };
}

async function cerrar(datos: { planillaId: string; anticipoId: string }) {
  const { propietario } = contabilidad.cuenta;
  await propietario.post(`${RUTA_DE_PLANILLAS}/${datos.planillaId}/anular`, { motivo: 'Cierre de la prueba contable' });
  await anularParaCerrar(propietario, datos.anticipoId);
}

async function saldoDelDescuento(anticipoId: string): Promise<number> {
  const descuento = await contabilidad.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${anticipoId}`);
  return Math.round(Number(descuento.cuerpo.saldo) * 100);
}

describe('el crédito a cuentas por cobrar a empleados al aprobar un finiquito con un anticipo ajustado', () => {
  it('un anticipo ajustado por debajo del saldo acredita solo lo aplicado y el auxiliar queda con el saldo del descuento', async () => {
    const { anticipo, planillaId } = await finiquitoConAnticipo();
    const linea = await ajustar({ planillaId, monto: '1.00', anticipoId: anticipo.id });
    expect(linea).toMatchObject({ monto: '1.00', montoAjustado: '1.00', pendienteNoDescontado: '4999.00' });

    const { credito, auxiliar } = await aprobarYMedir({ planillaId, anticipoId: anticipo.id });

    expect(credito).toBe(100);
    expect(auxiliar).toBe(await saldoDelDescuento(anticipo.id));
    expect(auxiliar).toBe(499_900);
    await cerrar({ planillaId, anticipoId: anticipo.id });
  });

  it('un anticipo reducido por falta de disponible acredita lo aplicado, no lo ajustado ni el saldo', async () => {
    const { anticipo, planillaId } = await finiquitoConAnticipo();
    const original = delAnticipo(await reciboDe(planillaId), anticipo.id);
    expect(Number(original.monto)).toBeLessThan(4000);

    const linea = await ajustar({ planillaId, monto: '4000.00', anticipoId: anticipo.id });
    expect(linea).toMatchObject({ monto: original.monto, montoAjustado: '4000.00' });
    const aplicado = Math.round(Number(linea.monto) * 100);

    const { credito, auxiliar } = await aprobarYMedir({ planillaId, anticipoId: anticipo.id });

    expect(credito).toBe(aplicado);
    expect(auxiliar).toBe(await saldoDelDescuento(anticipo.id));
    expect(auxiliar).toBe(500_000 - aplicado);
    await cerrar({ planillaId, anticipoId: anticipo.id });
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
