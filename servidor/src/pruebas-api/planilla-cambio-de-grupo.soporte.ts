import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, type CuentaDePrueba } from './soporte/escenarios.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, datosDePuesto } from './planilla-trabajadores.soporte.js';

/** Lo que las pruebas de quien cambia de grupo de pago a media semana necesitan (PL-DESC-a). */
export interface PruebaDeCambioDeGrupo {
  entorno: EntornoApi;
  cuenta: CuentaDePrueba;
  aprobador: ClienteApi;
}

export const crearAprobador = (entorno: EntornoApi, cuenta: CuentaDePrueba): Promise<ClienteApi> =>
  crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Descanso',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });

export async function pedir({ cuenta }: PruebaDeCambioDeGrupo, ruta: string, datos: object) {
  const respuesta = await cuenta.propietario.post(ruta, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

/** Una persona con jornal de Q150 en el grupo semanal (o quincenal) de un escenario nuevo. */
async function personaEnGrupo(
  prueba: PruebaDeCambioDeGrupo,
  { puestoId, codigo, diaDeDescanso }: { puestoId: string; codigo?: string; diaDeDescanso?: number | undefined },
): Promise<EscenarioDePlanilla> {
  const grupo = codigo
    ? await pedir(prueba, '/api/planilla/grupos-de-pago', {
        codigo,
        nombre: `Grupo ${codigo}`,
        periodicidad: 'quincenal',
        diaDeDescanso,
        localidadId: null,
        activo: true,
      })
    : null;
  const condicion = { puestoId, ...(grupo && { grupoDePagoId: grupo.id as string }) };
  const preparado = await prepararPlanilla(prueba.cuenta, { condicion });
  return { ...preparado, grupoDePagoId: grupo?.id ?? preparado.grupoDePagoId };
}

/**
 * Una persona con jornal de Q150 en un grupo semanal que pasa en `desde` a otro grupo, semanal o, si se pide,
 * quincenal (con el día de descanso que se diga).
 */
export async function personaQueCambiaDeGrupo(
  prueba: PruebaDeCambioDeGrupo,
  opciones: { desde: string; numero: number; segundoEsQuincenal?: boolean; descansoDelSegundo?: number },
) {
  const { desde, numero, segundoEsQuincenal, descansoDelSegundo } = opciones;
  const puesto = await pedir(prueba, '/api/planilla/puestos', datosDePuesto(numero, { salarioBase: '150' }));
  const puestoId: string = puesto.id;
  const origen = await personaEnGrupo(prueba, { puestoId });
  const otro = await personaEnGrupo(prueba, {
    puestoId,
    ...(segundoEsQuincenal && { codigo: `QUI-${numero}`, diaDeDescanso: descansoDelSegundo }),
  });
  const nueva = altaDeTrabajador(otro, { condicion: { puestoId } }).condicion;
  await pedir(prueba, `/api/planilla/trabajadores/${origen.trabajadorId}/condiciones`, {
    ...nueva,
    vigenteDesde: desde,
  });
  return { origen, destino: { ...origen, grupoDePagoId: otro.grupoDePagoId } };
}

export async function planillaCalculada(
  prueba: PruebaDeCambioDeGrupo,
  datos: { grupoDePagoId: string; periodo: { desde: string; hasta: string }; novedades: object[] },
): Promise<string> {
  const { grupoDePagoId, periodo, novedades } = datos;
  const { id } = await pedir(prueba, RUTA_DE_PLANILLAS, { grupoDePagoId, ...periodo });
  await registrarYCalcular(prueba, id, novedades);
  return id;
}

export async function registrarYCalcular(prueba: PruebaDeCambioDeGrupo, planillaId: string, novedades: object[]) {
  await pedir(prueba, `${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, { novedades });
  await pedir(prueba, `${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
}

export async function aprobar({ aprobador }: PruebaDeCambioDeGrupo, planillaId: string): Promise<void> {
  const respuesta = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

interface Recibo {
  lineas: { codigo: string; monto: string; cantidad: string | null }[];
}

/** El monto y los días del séptimo del recibo. */
export async function septimoDe({ cuenta }: PruebaDeCambioDeGrupo, planillaId: string) {
  const recibo: Recibo = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo[0];
  const linea = recibo.lineas.find(({ codigo }) => codigo === 'SEPTIMO');
  return [linea?.monto, linea?.cantidad];
}

/** El monto de cada línea de séptimo del recibo (una por semana). */
export async function septimosDe({ cuenta }: PruebaDeCambioDeGrupo, planillaId: string): Promise<string[]> {
  const recibo: Recibo = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo[0];
  return recibo.lineas.filter(({ codigo }) => codigo === 'SEPTIMO').map(({ monto }) => monto);
}
