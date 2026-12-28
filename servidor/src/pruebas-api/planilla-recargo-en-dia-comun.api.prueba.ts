/**
 * QA-15, fallo 3: quitar o acortar un asueto con trabajo ya anotado con recargo deja la planilla sin aprobar hasta volverlo
 * día común. Jornal de Q128.00 (Q16.00 la hora); semanas de lunes a domingo desde el 2 de marzo de 2026.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  accionesDeAsuetos,
  datosDelAsueto,
  MOTIVOS,
  pagado,
  prepararAsuetos,
  RUTA_DE_ASUETOS,
} from './planilla-asuetos-de-empresa.soporte.js';
import { crearConceptoPorUnidad } from './planilla-cuadrillas-revision.soporte.js';
import {
  crearPlanillaDeLaSemana,
  novedadDeDias,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDePersona } from './planilla-reportes-contingencia.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;
let cajas: string;
let enDescanso: string;

const { enLaPlanilla, exito, asuetoDeEmpresa } = accionesDeAsuetos(() => ({ cuenta, de }));

const recargo = (fecha: string) => ({
  ...novedadDeDias(de, fecha, '8'),
  clase: 'horas_en_descanso_o_asueto',
  conceptoId: enDescanso,
});

const revision = async (id: string) => (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`)).cuerpo;

const resolver = (id: string, fecha: string, { accion = 'volver_dia_comun', trabajadorId = de.trabajadorId } = {}) =>
  enLaPlanilla(id, 'dias-en-descanso', {
    fecha,
    accion,
    motivo: 'La fecha cambió.',
    personas: [{ trabajadorId }],
  });

async function acortar(asuetoId: string, fecha: string): Promise<void> {
  const acortado = { ...datosDelAsueto(fecha), medioDia: true };
  expect((await cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${asuetoId}`, acortado)).estado).toBe(200);
}

/** Una persona con sueldo de Q896.00 por semana (Q128.00 diarios), sola en su grupo. */
async function personaConSueldoSemanal(): Promise<{ grupoDePagoId: string; trabajadorId: string }> {
  const grupo = await cuenta.propietario.post('/api/planilla/grupos-de-pago', {
    codigo: 'SUELDO-SEM',
    nombre: 'Sueldo semanal',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(901, { tipoDePago: 'sueldo', salarioBase: '896', unidadDelSalario: 'semana' }),
  );
  const alta = await altaDePersona(cuenta, {
    escenario: de,
    puestoId: puesto.cuerpo.id as string,
    cambios: { condicion: { grupoDePagoId: grupo.cuerpo.id } },
  });
  return { grupoDePagoId: grupo.cuerpo.id as string, trabajadorId: alta.trabajadorId };
}

async function quitar(asuetoId: string): Promise<void> {
  expect((await cuenta.propietario.delete(`${RUTA_DE_ASUETOS}/${asuetoId}`)).estado).toBe(204);
}

/** La planilla no se aprueba y nombra el recargo; al volverlo día común queda calculada de nuevo. */
async function volverDiaComun(id: string, fecha: string): Promise<void> {
  await exito(id, 'calcular');
  const rechazada = await enLaPlanilla(id, 'aprobar', MOTIVOS);
  expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('recargos_en_dia_comun');
  expect((await revision(id)).recargosEnDiaComun).toMatchObject([{ fecha, personas: [{ horas: '8.00' }] }]);
  const resuelto = await resolver(id, fecha);
  expect(resuelto.cuerpo, JSON.stringify(resuelto.cuerpo)).toEqual({ resueltas: 1 });
  await exito(id, 'calcular');
  expect((await revision(id)).recargosEnDiaComun).toEqual([]);
}

async function conRecargoPorElBoton(fecha: string, anotado: object): Promise<{ id: string; asuetoId: string }> {
  const asuetoId = await asuetoDeEmpresa(fecha);
  const id = await conAnotado(fecha, [anotado]);
  expect((await resolver(id, fecha, { accion: 'pagar_con_recargo' })).estado).toBe(200);
  await exito(id, 'calcular');
  return { id, asuetoId };
}

/** La planilla de la semana de `fecha` con lo anotado, ya calculada. */
async function conAnotado(fecha: string, novedades: object[]): Promise<string> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, de, semanaDe(fecha));
  await exito(planilla.id, 'novedades', { novedades });
  await exito(planilla.id, 'calcular');
  return planilla.id;
}

const semanaDe = (fecha: string): number =>
  Math.floor((Date.parse(fecha) - Date.parse('2026-03-02')) / (7 * 86_400_000));

beforeAll(async () => {
  ({ cuenta, de } = await prepararAsuetos(entorno, 'Recargo sobrante'));
  cajas = await crearConceptoPorUnidad(cuenta, 'CAJA_A_MANO', '2');
  const [fila] = await comoPropietario<{ id: string }>(
    `select c.id from planilla.conceptos c join planilla.trabajadores t on t.empresa_id = c.empresa_id
      where t.id = $1 and c.clave_de_sistema = 'trabajo_en_descanso_o_asueto'`,
    [de.trabajadorId],
  );
  enDescanso = fila!.id;
}, 120_000);

describe('el recargo que quedó en un día común', () => {
  it('escrito a mano y eliminado el asueto: pasa a un día de jornal', async () => {
    const asuetoId = await asuetoDeEmpresa('2026-05-20');
    const comunes = ['2026-05-18', '2026-05-19'].map((dia) => novedadDeDias(de, dia));
    const id = await conAnotado('2026-05-20', [...comunes, recargo('2026-05-20')]);
    await quitar(asuetoId);

    await volverDiaComun(id, '2026-05-20');

    expect(await pagado(id, 'jornal')).toBe('384.00');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('0.00');
    await exito(id, 'aprobar', MOTIVOS);
  }, 120_000);

  it('puesto con «Pagar con recargo» sobre cajas: vuelven las cajas', async () => {
    const unidades = { ...novedadDeDias(de, '2026-05-27', '100'), clase: 'unidades', conceptoId: cajas };
    const { id, asuetoId } = await conRecargoPorElBoton('2026-05-27', unidades);
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('300.00');
    await quitar(asuetoId);

    await volverDiaComun(id, '2026-05-27');

    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('0.00');
    const [linea] = await comoPropietario<{ monto: string }>(
      `select l.monto from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
        where r.planilla_id = $1 and l.concepto_id = $2`,
      [id, cajas],
    );
    expect(linea?.monto).toBe('200.00');
  }, 120_000);

  it('el asueto acortado a medio día: la mañana queda común y solo la tarde lleva recargo', async () => {
    const asuetoId = await asuetoDeEmpresa('2026-06-03');
    const comunes = ['2026-06-01', '2026-06-02'].map((dia) => novedadDeDias(de, dia));
    const id = await conAnotado('2026-06-03', [...comunes, recargo('2026-06-03')]);
    await acortar(asuetoId, '2026-06-03');

    await volverDiaComun(id, '2026-06-03');

    // Dos días y la mañana a jornal; la tarde, 4 h x Q16.00 x 1.5.
    expect(await pagado(id, 'jornal')).toBe('320.00');
    expect(await pagado(id, 'trabajo_en_descanso_o_asueto')).toBe('96.00');
  }, 120_000);

  it('a quien cobra sueldo, al acortarse el asueto le queda el recargo de la tarde', async () => {
    const sueldo = await personaConSueldoSemanal();
    const asuetoId = await asuetoDeEmpresa('2026-06-10');
    const planilla = await crearPlanillaDeLaSemana(cuenta, { ...de, grupoDePagoId: sueldo.grupoDePagoId }, 14);
    const anotado = { ...recargo('2026-06-10'), trabajadorId: sueldo.trabajadorId };
    await exito(planilla.id, 'novedades', { novedades: [anotado] });
    await exito(planilla.id, 'calcular');
    expect(await pagado(planilla.id, 'trabajo_en_descanso_o_asueto')).toBe('192.00');
    await acortar(asuetoId, '2026-06-10');
    await exito(planilla.id, 'calcular');

    const resuelto = await resolver(planilla.id, '2026-06-10', { trabajadorId: sueldo.trabajadorId });
    expect(resuelto.cuerpo, JSON.stringify(resuelto.cuerpo)).toEqual({ resueltas: 1 });
    await exito(planilla.id, 'calcular');

    // Q896.00 por semana: Q16.00 la hora; 4 h de la tarde x 1.5.
    expect(await pagado(planilla.id, 'trabajo_en_descanso_o_asueto')).toBe('96.00');
    expect((await revision(planilla.id)).recargosEnDiaComun).toEqual([]);
  }, 120_000);

  it('sobre cajas y con el asueto acortado: no las cambia por medio jornal, pide anotarlas', async () => {
    const unidades = { ...novedadDeDias(de, '2026-06-17', '40'), clase: 'unidades', conceptoId: cajas };
    const { id, asuetoId } = await conRecargoPorElBoton('2026-06-17', unidades);
    await acortar(asuetoId, '2026-06-17');
    await exito(id, 'calcular');

    const rechazado = await resolver(id, '2026-06-17');

    expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe('dia_comun_no_se_resuelve_asi');
    expect((await revision(id)).recargosEnDiaComun).toMatchObject([{ personas: [{ horas: '8.00' }] }]);
  }, 120_000);
});
