import type { ClienteApi } from './soporte/cliente-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

export const RUTA_DE_DESCUENTOS = '/api/planilla/descuentos';
export const PERMISOS_BASE_DE_DESCUENTOS = [
  'planilla.planillas.ver',
  'planilla.grupos-de-pago.ver-todos',
  'empresas.localidades.ver-todas',
];

/** La deuda con el patrono lleva su subtipo y su constancia (§37.3). */
export const CONSTANCIA_DE_PRESTAMO = {
  subtipoDeDeuda: 'prestamo',
  constanciaTipo: 'documento_firmado',
  constanciaNumero: 'P-001',
};

export const prestamoDe = (escenario: EscenarioDePlanilla, cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  clase: 'prestamo_de_tercero',
  forma: 'cuota',
  cuota: '10.00',
  montoTotal: '100.00',
  fechaDeInicio: '2026-03-02',
  autorizacionEscrita: true,
  ...(cambios.clase === 'deuda_con_el_patrono' ? CONSTANCIA_DE_PRESTAMO : {}),
  ...cambios,
});

export const embargoDe = (escenario: EscenarioDePlanilla, cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  clase: 'embargo_comun',
  forma: 'cuota',
  cuota: '100.00',
  fechaDeInicio: '2026-03-02',
  juzgado: 'Juzgado Primero de Familia',
  expediente: '01234-2026-00001',
  fechaDeNotificacion: '2026-02-20',
  enLaLiquidacion: 'no_alcanza',
  beneficiarioTerceroId: escenario.terceroId,
  ...cambios,
});

export async function crearDescuento(cliente: ClienteApi, cuerpo: Record<string, unknown>) {
  const respuesta = await cliente.post(RUTA_DE_DESCUENTOS, cuerpo);
  if (respuesta.estado !== 201) throw new Error(`Descuento: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
  return respuesta.cuerpo as { id: string; [campo: string]: unknown };
}

/** Crea la semana `n` con cinco días de jornal registrados y devuelve el id de la planilla. */
export async function planillaConDias(
  cuenta: CuentaDePrueba,
  datos: { escenario: EscenarioDePlanilla; semana: number },
): Promise<string> {
  const { escenario, semana } = datos;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, semana);
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * semana));
  const novedades = [0, 1, 2, 3, 4].map((dia) =>
    novedadDeDias(escenario, new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10)),
  );
  const registro = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  if (registro.estado !== 201) throw new Error(`Novedades: ${registro.estado} ${JSON.stringify(registro.cuerpo)}`);
  return planilla.id;
}

export interface ReciboDeLaPrueba {
  neto: string;
  avisos: Array<{ codigo: string; detalle: string | null }>;
  lineas: Array<{
    codigo: string;
    monto: string;
    pendienteNoDescontado: string;
    descuentoProgramadoId: string | null;
    naturaleza: string;
  }>;
}

export const recibosDe = async (cliente: ClienteApi, planillaId: string) =>
  (await cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo as ReciboDeLaPrueba[];
