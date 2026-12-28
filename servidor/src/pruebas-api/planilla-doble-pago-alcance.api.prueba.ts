import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, semana } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { pagoDeBono, preparar } from './planilla-doble-pago-de-prestaciones.soporte.js';

/** PL-20b: los avisos de un pago dejan ver montos, así que solo se piden de quien se ve en el grupo de la planilla. */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
let encargado: ClienteApi;
let planillaId: string;
let deOtroGrupo: string;

const pedirAviso = async (cliente: ClienteApi, datos: { planillaId?: string; trabajadorId?: string }) => {
  const { clase: _, ...pago } = await pagoDeBono(contabilidad, { monto: '9999999.00', fecha: semana(3).desde });
  return cliente.post(`${RUTA_DE_PLANILLAS}/${datos.planillaId ?? planillaId}/aviso-de-prestacion`, {
    ...pago,
    ...(datos.trabajadorId && { trabajadorId: datos.trabajadorId }),
  });
};

/** Otra persona, contratada en un grupo que el encargado no tiene asignado. */
async function personaDeOtroGrupo(): Promise<string> {
  const { cuenta, escenario } = contabilidad;
  const grupo = await cuenta.propietario.post('/api/planilla/grupos-de-pago', {
    codigo: 'OTRO',
    nombre: 'Otro grupo',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  expect(grupo.estado, JSON.stringify(grupo.cuerpo)).toBe(201);
  const propio = { ...escenario, terceroId: await nuevaPersona(cuenta), grupoDePagoId: grupo.cuerpo.id as string };
  const alta = await cuenta.propietario.post('/api/planilla/trabajadores', altaDeTrabajador(propio));
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  return alta.cuerpo.trabajador.id as string;
}

beforeAll(async () => {
  contabilidad = await preparar(entorno, {
    nombre: 'Alcance del aviso',
    usuario: 'avisoalcance',
    fuente: 'Acuerdo de prueba alcance del aviso',
  });
  const { cuenta, escenario } = contabilidad;
  deOtroGrupo = await personaDeOtroGrupo();
  planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 3)).id;
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'De un grupo',
    permisos: [
      'planilla.planillas.ver',
      'planilla.novedades.crear',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver',
      'empresas.localidades.ver-todas',
    ],
  });
  const id = (await encargado.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await cuenta.propietario.put(`/api/planilla/grupos-de-pago/accesos/${id}`, {
    grupoIds: [escenario.grupoDePagoId],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
});

describe('el aviso de un pago solo de quien se ve', () => {
  it('de una persona de su grupo responde los avisos', async () => {
    const respuesta = await pedirAviso(encargado, {});
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });

  it('de una persona de otro grupo responde «no encontrado», igual que de una que no existe', async () => {
    const ajena = await pedirAviso(encargado, { trabajadorId: deOtroGrupo });
    const inexistente = await pedirAviso(encargado, { trabajadorId: crypto.randomUUID() });

    expect([ajena.estado, inexistente.estado]).toEqual([404, 404]);
    expect(ajena.cuerpo).toEqual(inexistente.cuerpo);
  });

  it('el dueño tampoco la mide en la planilla de un grupo que no es el suyo', async () => {
    const respuesta = await pedirAviso(contabilidad.cuenta.propietario, { trabajadorId: deOtroGrupo });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(404);
  });

  it('de una planilla que no existe responde «no encontrado»', async () => {
    const respuesta = await pedirAviso(encargado, { planillaId: crypto.randomUUID() });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(404);
  });
});
