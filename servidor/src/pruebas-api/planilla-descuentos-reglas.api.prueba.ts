import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  embargoDe,
  planillaConDias,
  prestamoDe,
  recibosDe,
} from './planilla-descuentos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let sinEmbargos: ClienteApi;
let sinMontos: ClienteApi;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de reglas'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de reglas',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reglas de descuentos',
    usuario: 'propietarioreglasdescuentos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  const cierre = ['planilla.descuentos.ver', 'planilla.descuentos.editar', 'planilla.descuentos.anular'];
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Reglas',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  sinEmbargos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin embargos',
    apellidos: 'Reglas',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, ...cierre, 'planilla.montos.ver'],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'Reglas',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, ...cierre, 'planilla.embargos.ver'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de reglas'`, []);
});

const MOTIVO = { motivo: 'Se registró para la prueba' };
const nuevaSemana = () => planillaConDias(cuenta, { escenario, semana: semana++ });
const calcular = async (planillaId: string) => {
  const r = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  if (r.estado !== 200) throw new Error(JSON.stringify(r.cuerpo));
  return r;
};
const aprobar = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' });
const anular = (id: string) => cuenta.propietario.post(`${RUTA}/${id}/anular`, MOTIVO);
const lineaDe = async (planillaId: string, descuentoId: string) =>
  (await recibosDe(cuenta.propietario, planillaId))[0]!.lineas.find((l) => l.descuentoProgramadoId === descuentoId);

describe('tope mensual de un descuento', () => {
  it('con la forma monto_mensual las planillas del mes no pasan del tope entre todas', async () => {
    const descuento = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { forma: 'monto_mensual', cuota: '30.00', montoTotal: '500.00' }),
    );
    const primera = await nuevaSemana();
    const segunda = await nuevaSemana();

    await calcular(primera);
    await calcular(segunda);

    expect((await lineaDe(primera, descuento.id))?.monto).toBe('30.00');
    expect(await lineaDe(segunda, descuento.id)).toBeUndefined();
    await anular(descuento.id);
  });
});

describe('el alcance de un descuento sigue a la persona', () => {
  it('al cambiar de condición, sus descuentos pasan a la localidad y al grupo nuevos', async () => {
    const otro = await prepararEscenario(cuenta);
    const terceroId = await nuevaPersona(cuenta);
    const alta = await cuenta.propietario.post(
      '/api/planilla/trabajadores',
      altaDeTrabajador({ ...escenario, terceroId }),
    );
    const trabajadorId = alta.cuerpo.trabajador.id as string;
    const descuento = await crearDescuento(cuenta.propietario, prestamoDe(escenario, { trabajadorId }));

    const nueva = { ...altaDeTrabajador(otro).condicion, vigenteDesde: '2026-04-01' };
    const cambio = await cuenta.propietario.post(`/api/planilla/trabajadores/${trabajadorId}/condiciones`, nueva);

    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBeLessThan(300);
    const [fila] = await comoPropietario<{ localidad_id: string; grupo_de_pago_id: string }>(
      'select localidad_id, grupo_de_pago_id from planilla.descuentos_programados where id = $1',
      [descuento.id],
    );
    expect(fila).toEqual({ localidad_id: otro.localidadId, grupo_de_pago_id: otro.grupoDePagoId });
  });
});

describe('terminar y anular piden lo mismo que escribir', () => {
  it('sin ver embargos, un embargo no existe: ni se termina ni se anula', async () => {
    const embargo = await crearDescuento(cuenta.propietario, embargoDe(escenario));

    const terminar = await sinEmbargos.post(`${RUTA}/${embargo.id}/terminar`, MOTIVO);
    const anulado = await sinEmbargos.post(`${RUTA}/${embargo.id}/anular`, MOTIVO);

    expect(terminar.estado).toBe(404);
    expect(anulado.estado).toBe(404);
    expect((await cuenta.propietario.get(`${RUTA}/${embargo.id}`)).cuerpo.estado).toBe('vigente');
    await anular(embargo.id);
  });

  it('sin ver montos no se termina ni se anula un descuento', async () => {
    const descuento = await crearDescuento(cuenta.propietario, prestamoDe(escenario));

    const terminar = await sinMontos.post(`${RUTA}/${descuento.id}/terminar`, MOTIVO);
    const anulado = await sinMontos.post(`${RUTA}/${descuento.id}/anular`, MOTIVO);

    expect(terminar.cuerpo.error.codigo).toBe('montos_sin_permiso');
    expect(anulado.cuerpo.error.codigo).toBe('montos_sin_permiso');
    await anular(descuento.id);
  });
});

describe('aprobar con los descuentos de lo calculado', () => {
  it('un descuento anulado después de calcular obliga a calcular de nuevo', async () => {
    const descuento = await crearDescuento(cuenta.propietario, prestamoDe(escenario));
    const planillaId = await nuevaSemana();
    await calcular(planillaId);
    await anular(descuento.id);

    const rechazada = await aprobar(planillaId);
    await calcular(planillaId);
    const aprobada = await aprobar(planillaId);

    expect(rechazada.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });

  it('un embargo registrado después de calcular tampoco se deja pasar', async () => {
    const planillaId = await nuevaSemana();
    await calcular(planillaId);
    const embargo = await crearDescuento(cuenta.propietario, embargoDe(escenario));

    const rechazada = await aprobar(planillaId);
    await calcular(planillaId);
    const aprobada = await aprobar(planillaId);

    expect(rechazada.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect((await lineaDe(planillaId, embargo.id))?.monto).toBe('100.00');
  });
});

describe('el recibo y los embargos', () => {
  it('sin ver embargos, el recibo no dice que la línea es un embargo de alimentos', async () => {
    const alimentos = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, { clase: 'embargo_alimentos', cuota: '50.00' }),
    );
    const planillaId = await nuevaSemana();
    await calcular(planillaId);

    const completo = (await recibosDe(cuenta.propietario, planillaId))[0]!;
    const reducido = (await recibosDe(aprobador, planillaId))[0]!;

    expect(completo.lineas.some((l) => l.codigo === 'EMB_ALIMENTOS' && l.descuentoProgramadoId === alimentos.id)).toBe(
      true,
    );
    expect(reducido.lineas.some((l) => l.naturaleza === 'embargo_alimentos')).toBe(false);
    const judiciales = reducido.lineas.filter((l) => l.naturaleza === 'embargo_judicial');
    const embargos = completo.lineas.filter((l) => l.naturaleza.startsWith('embargo'));
    expect(judiciales).toHaveLength(embargos.length);
    expect(judiciales.every((l) => l.codigo === 'EMB_JUDICIAL' && l.descuentoProgramadoId === null)).toBe(true);
    await anular(alimentos.id);
  });
});
