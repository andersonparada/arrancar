import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe, recibosDe } from './planilla-descuentos.soporte.js';

/**
 * PL-8f, segunda revisión (2026-12-21): lo notificado entre la fecha de fin y el día del cálculo se retiene, y el candado de
 * aprobación del finiquito usa ese mismo corte: registrar o anular un embargo después de calcular bloquea la aprobación.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba corte del finiquito';

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito corte',
    usuario: 'propietariofiniquitocorte',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del corte',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  await terminarYAprobarLaOrdinaria();
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

async function terminarYAprobarLaOrdinaria(): Promise<void> {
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

/**
 * Un embargo notificado después de la fecha de fin y antes de calcular el finiquito. La API no deja registrarlo con inicio
 * posterior al fin de la relación, así que se registra con inicio dentro de ella y se corre su inicio a mano (como dueño de la base).
 */
async function embargoTardio() {
  const embargo = await crearDescuento(
    cuenta.propietario,
    embargoDe(escenario, { clase: 'embargo_alimentos', enLaLiquidacion: 'hasta_el_limite' }),
  );
  await comoPropietario(
    "update planilla.descuentos_programados set fecha_de_inicio = '2026-03-10', fecha_de_notificacion = '2026-03-10', actualizado_en = now() where id = $1",
    [embargo.id],
  );
  return embargo;
}

async function crearFiniquito(): Promise<string> {
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

const calcular = async (id: string) => {
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
};
const aprobar = (id: string) => aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, MOTIVO);
const descartar = (id: string) => cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${id}`);
const anularDescuento = (id: string) =>
  cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/anular`, { motivo: 'Cierre de la prueba' });
const lineaDe = async (planillaId: string, descuentoId: string) =>
  (await recibosDe(cuenta.propietario, planillaId))[0]!.lineas.find((l) => l.descuentoProgramadoId === descuentoId);

describe('el finiquito toma los embargos hasta el día del cálculo', () => {
  it('retiene el embargo notificado después de la fecha de fin y antes de calcular', async () => {
    const embargo = await embargoTardio();
    const id = await crearFiniquito();

    await calcular(id);

    expect(await lineaDe(id, embargo.id)).toMatchObject({ monto: '9.42' });
    await descartar(id);
    await anularDescuento(embargo.id);
  });

  it('registrar un embargo después de calcular bloquea la aprobación hasta recalcular', async () => {
    const id = await crearFiniquito();
    await calcular(id);
    const embargo = await embargoTardio();

    const bloqueada = await aprobar(id);

    expect(bloqueada.estado).toBe(422);
    expect(bloqueada.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    await calcular(id);
    expect(await lineaDe(id, embargo.id)).toMatchObject({ monto: '9.42' });
    await descartar(id);
    await anularDescuento(embargo.id);
  });

  it('anular, después de calcular, un embargo que ya se retuvo también la bloquea', async () => {
    const embargo = await embargoTardio();
    const id = await crearFiniquito();
    await calcular(id);
    await anularDescuento(embargo.id);

    const bloqueada = await aprobar(id);

    expect(bloqueada.estado).toBe(422);
    expect(bloqueada.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    await calcular(id);
    expect(await lineaDe(id, embargo.id)).toBeUndefined();
    await descartar(id);
  });
});
