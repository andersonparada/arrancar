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
  apagarElComplemento,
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
  await apagarElComplemento(entorno, cuenta);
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

/** Un embargo notificado después de la fecha de fin: la API lo registra con un usuario normal, con la ubicación de la relación (PL-8f). */
async function embargoTardio() {
  return crearDescuento(
    cuenta.propietario,
    embargoDe(escenario, {
      clase: 'embargo_alimentos',
      enLaLiquidacion: 'hasta_el_limite',
      fechaDeInicio: '2026-03-10',
      fechaDeNotificacion: '2026-03-10',
    }),
  );
}

/** La fecha de hoy en Guatemala, como la usa el candado de aprobación del finiquito. */
const hoyEnGuatemala = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });

/** Un embargo notificado hoy, es decir, después del día en que se calculó el finiquito si se mueve el cálculo a ayer. */
async function embargoDeHoy() {
  return crearDescuento(
    cuenta.propietario,
    embargoDe(escenario, {
      clase: 'embargo_alimentos',
      enLaLiquidacion: 'hasta_el_limite',
      fechaDeInicio: hoyEnGuatemala(),
      fechaDeNotificacion: hoyEnGuatemala(),
    }),
  );
}

/** Deja el cálculo del finiquito como hecho un día antes, para probar el corte del día de aprobar. */
const calculadoAyer = (id: string) =>
  comoPropietario("update planilla.planillas set calculada_en = calculada_en - interval '1 day' where id = $1", [id]);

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

    expect(await lineaDe(id, embargo.id)).toMatchObject({ monto: '13.19' });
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
    expect(await lineaDe(id, embargo.id)).toMatchObject({ monto: '13.19' });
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

describe('el corte de lo notificado es el día de aprobar, no el del cálculo', () => {
  it('un embargo de hoy registrado después de calcular bloquea la aprobación aunque el cálculo sea de un día anterior', async () => {
    const id = await crearFiniquito();
    await calcular(id);
    await calculadoAyer(id);
    const embargo = await embargoDeHoy();

    const bloqueada = await aprobar(id);

    expect(bloqueada.estado).toBe(422);
    expect(bloqueada.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    await descartar(id);
    await anularDescuento(embargo.id);
  });

  it('al ajustar una línea, el recálculo lee los descuentos con el corte del último cálculo: lo posterior no entra', async () => {
    const id = await crearFiniquito();
    await calcular(id);
    await calculadoAyer(id);
    const embargo = await embargoDeHoy();
    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/recibos`)).cuerpo as Array<{
      id: string;
      lineas: Array<{ id: string; tipo: string }>;
    }>;
    const [recibo] = recibos;
    const linea = recibo!.lineas.find((l) => l.tipo === 'ingreso')!;

    const ajuste = await cuenta.propietario.patch(
      `${RUTA_DE_PLANILLAS}/${id}/recibos/${recibo!.id}/lineas/${linea.id}`,
      {
        monto: '1.00',
        motivo: 'Prueba del corte del recálculo',
      },
    );

    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(200);
    expect(await lineaDe(id, embargo.id)).toBeUndefined();
    await descartar(id);
    await anularDescuento(embargo.id);
  });
});
