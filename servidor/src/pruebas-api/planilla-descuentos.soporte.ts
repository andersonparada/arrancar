import { cargarAnticipo } from './planilla-anticipos-cargados.soporte.js';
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

/** El papel que pide cada clase (§37.20, punto 11). */
function constanciaDe(clase: string): Record<string, unknown> {
  if (clase === 'deuda_con_el_patrono') return CONSTANCIA_DE_PRESTAMO;
  if (clase.startsWith('embargo')) return {};
  if (clase === 'anticipo') return {};
  const constanciaTipo = clase === 'cuota_sindical' ? 'solicitud_del_sindicato' : 'autorizacion_del_trabajador';
  return { constanciaTipo, constanciaFecha: '2026-03-01' };
}

/** Lo que se retiene para un tercero dice quién lo recibe. */
function beneficiarioDe(escenario: EscenarioDePlanilla, clase: string): Record<string, unknown> {
  return ['prestamo_de_tercero', 'cuota_sindical', 'otro_voluntario'].includes(clase)
    ? { beneficiarioTerceroId: escenario.terceroId }
    : {};
}

/** Los datos del oficio de un embargo; los de alimentos siguen a los atrasos que se pidan. */
export function oficioDe(cambios: Record<string, unknown> = {}): Record<string, unknown> {
  const deAlimentos = {
    inicioSegunElOficio: 'no_lo_dice',
    traeAtrasos: cambios.alimentosAtrasadosDesde ? 'si' : 'no_los_ordena',
    alcanzaLoRetenido: 'no_lo_dice',
  };
  return {
    oficioNumero: 'O-2026-15',
    oficioFecha: cambios.fechaDeNotificacion ?? '2026-02-20',
    recibidaPor: 'Ana Pérez, administración',
    entregaOrdenada: 'al_beneficiario',
    queTraeElOficio: 'otra_parte',
    ...(cambios.clase === 'embargo_alimentos' ? deAlimentos : {}),
  };
}

/** Lo que un préstamo de tercero lleva siempre: la autorización escrita y su constancia. */
export const VOLUNTARIO = {
  autorizacionEscrita: true,
  constanciaTipo: 'autorizacion_del_trabajador',
  constanciaFecha: '2026-03-01',
};

export const prestamoDe = (escenario: EscenarioDePlanilla, cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  clase: 'prestamo_de_tercero',
  forma: 'cuota',
  cuota: '10.00',
  montoTotal: '100.00',
  fechaDeInicio: '2026-03-02',
  autorizacionEscrita: true,
  ...constanciaDe(String(cambios.clase ?? 'prestamo_de_tercero')),
  ...beneficiarioDe(escenario, String(cambios.clase ?? 'prestamo_de_tercero')),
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
  ...oficioDe(cambios),
  ...cambios,
});

export async function crearDescuento(cliente: ClienteApi, cuerpo: Record<string, unknown>) {
  if (cuerpo.clase === 'anticipo') return cargarAnticipo(cliente, cuerpo);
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
  devengado: string;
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
