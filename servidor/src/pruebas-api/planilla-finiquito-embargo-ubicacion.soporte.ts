import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, type CuentaDePrueba } from './soporte/escenarios.js';
import type { EscenaDeAvisos } from './planilla-finiquito-embargo-avisos.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  semana as semanaDe,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/** Quien calcula planillas viendo solo la localidad y el grupo de un escenario. */
export async function quienSoloVe(
  entorno: ReturnType<typeof usarEntornoApi>,
  datos: { cuenta: CuentaDePrueba; donde: EscenarioDePlanilla; apellidos: string },
): Promise<ClienteApi> {
  const { cuenta, donde, apellidos } = datos;
  const limitado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: `Solo ${apellidos}`,
    apellidos,
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.calcular',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'empresas.localidades.ver',
      'terceros.ver',
    ],
  });
  const usuarioId = (await limitado.get('/api/sesion')).cuerpo.usuario.id as string;
  const accesos = [
    await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
      localidadIds: [donde.localidadId],
    }),
    await cuenta.propietario.put(`/api/planilla/grupos-de-pago/accesos/${usuarioId}`, {
      grupoIds: [donde.grupoDePagoId],
    }),
  ];
  for (const acceso of accesos) expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
  return limitado;
}

/** La planilla de la semana `n` de ese grupo, con cinco días de jornal de la persona. */
export async function planillaDe(
  escena: EscenaDeAvisos,
  datos: { donde: EscenarioDePlanilla; semana: number; trabajadorId: string },
): Promise<string> {
  const { donde, semana, trabajadorId } = datos;
  const escenario = { ...escena.escenario, ...donde, conceptos: escena.escenario.conceptos, trabajadorId };
  const planilla = await crearPlanillaDeLaSemana(escena.cuenta, escenario, semana);
  const lunes = new Date(`${semanaDe(semana).desde}T00:00:00Z`);
  const novedades = [0, 1, 2, 3, 4].map((dia) => {
    const fecha = new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10);
    return novedadDeDias(escenario, fecha);
  });
  const registradas = await escena.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades,
  });
  expect(registradas.estado, JSON.stringify(registradas.cuerpo)).toBe(201);
  return planilla.id;
}

export const calcular = (cliente: ClienteApi, planillaId: string) =>
  cliente.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

export async function ubicacionDe(descuentoId: string) {
  const [fila] = await comoPropietario<{ localidad_id: string; grupo_de_pago_id: string }>(
    'select localidad_id, grupo_de_pago_id from planilla.descuentos_programados where id = $1',
    [descuentoId],
  );
  return fila;
}

/** La ordinaria de la semana `n` de ese grupo, calculada y aprobada: sin ella no se liquida a quien terminó en ella. */
export async function ordinariaAprobada(
  entorno: ReturnType<typeof usarEntornoApi>,
  escena: EscenaDeAvisos,
  datos: { semana: number; trabajadorId: string },
): Promise<void> {
  const planillaId = await planillaDe(escena, { donde: escena.escenario, ...datos });
  const aprobador = await crearUsuarioConPermisos(entorno, escena.cuenta, {
    nombres: `Ordinaria ${datos.semana}`,
    apellidos: 'Del embargo',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  await calcular(escena.cuenta.propietario, planillaId);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}
