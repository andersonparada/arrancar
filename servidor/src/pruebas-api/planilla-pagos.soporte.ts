import { expect } from 'vitest';
import type { EntornoApi } from './soporte/entorno-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

export const RUTA_DE_PAGOS = '/api/planilla/pagos';
export const RUTA_DE_RETIROS = '/api/planilla/retiros';

export const PERMISOS_DE_PAGOS = [
  'planilla.planillas.ver',
  'planilla.grupos-de-pago.ver-todos',
  'empresas.localidades.ver-todas',
];

/** Deja a la persona con cuenta bancaria, para que se le pueda transferir. */
export async function darCuentaBancaria(cuenta: CuentaDePrueba, trabajadorId: string): Promise<void> {
  await comoPropietario(
    `update planilla.trabajadores set banco = 'Banrural', tipo_de_cuenta = 'monetaria',
            numero_de_cuenta = '3012345678', cuenta_cambiada_en = now() - interval '400 days'
      where id = $1 and empresa_id = $2`,
    [trabajadorId, cuenta.empresaId],
  );
}

export interface PlanillaAprobada {
  planillaId: string;
  reciboId: string;
  netoCentavos: number;
}

const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };

/** Crea la semana `n` con cinco días trabajados, la calcula y la aprueba; devuelve su único recibo. */
export async function planillaAprobada(
  cuenta: CuentaDePrueba,
  datos: { escenario: EscenarioDePlanilla; semana: number; aprobador: ClienteApi },
): Promise<PlanillaAprobada> {
  const { escenario, semana, aprobador } = datos;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, semana);
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * semana));
  const novedades = [0, 1, 2, 3, 4].map((dia) =>
    novedadDeDias(escenario, new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10)),
  );
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`)).cuerpo;
  return { planillaId: planilla.id, reciboId: recibo.id, netoCentavos: Math.round(Number(recibo.neto) * 100) };
}

/** El estado de la planilla y del pago de su recibo, tal como están en la base. */
export async function estadoDe(planillaId: string): Promise<{ planilla: string; recibo: string }> {
  const [fila] = await comoPropietario<{ planilla: string; recibo: string }>(
    `select p.estado as planilla, r.estado_de_pago as recibo
       from planilla.planillas p join planilla.recibos r on r.planilla_id = p.id where p.id = $1`,
    [planillaId],
  );
  return fila!;
}

/**
 * Pone una variable de Planilla en el nivel empresa (soporte la cambia con la empresa activa; las auditadas piden motivo);
 * un valor `null` la restablece.
 */
export async function fijarVariableDePlanilla(
  entorno: EntornoApi,
  empresaId: string,
  datos: { clave: string; valor: unknown },
): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  const ruta = `/api/configuracion/${datos.clave}`;
  const respuesta =
    datos.valor === null
      ? await entorno.soporte.delete(`${ruta}?nivel=empresa&motivo=Prueba`)
      : await entorno.soporte.put(ruta, { nivel: 'empresa', valor: datos.valor, motivo: 'Prueba de retiros' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

/** Las pruebas que abren retiros grandes sin aprobar antes parten de `sin_tope`. */
export function fijarTopeDeRetiros(entorno: EntornoApi, empresaId: string, valor: 'por_pagar' | 'sin_tope' | null) {
  return fijarVariableDePlanilla(entorno, empresaId, { clave: 'planilla.retiros.tope', valor });
}
