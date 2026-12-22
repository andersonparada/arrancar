import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { LineaDeEventoDePlanilla } from '../../../../core/contratos/planilla.contratos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import type { LineaPlanificada } from '../plan-de-hecho.js';
import { lineaDelRolDeOrigen } from './planilla-origen-de-descuentos.js';

/**
 * El reintegro de un descuento y la condonación aplicada: cada uno mueve el mismo rol, tercero y reserva que el descuento de
 * origen (partida doble; E1 y E2). El reintegro carga ese rol contra los sueldos por pagar (el neto ya los acredita) y nunca va a
 * gasto ni a costo; la condonación aplicada lo abona, y su par, el ingreso afecto, sí es gasto o costo.
 */
export function lineasDelDescuentoDeOrigen(linea: LineaDeEventoDePlanilla): LineaPlanificada[] {
  const monto = linea.montoCentavos;
  const clase = linea.claseDeDescuento;
  if (!clase) throw new HechoIncompleto('planilla.planilla_aprobada', 'claseDeDescuento');
  const origen = {
    clase,
    terceroId: linea.terceroId ?? '',
    beneficiarioTerceroId: linea.beneficiarioTerceroId,
    reserva: linea.reserva,
  };
  if (linea.naturaleza === 'reintegro_de_descuento') return [lineaDelRolDeOrigen(origen, { debe: monto })];
  return [lineaDelRolDeOrigen(origen, { haber: monto })];
}

/**
 * La cuota laboral del IGSS que no cupo en el recibo la asume el patrono (E4): Debe su rol propio, que sin enlace usa el gasto
 * no deducible (la LAT deduce las cuotas patronales, no la laboral que asume el patrono) / Haber la cuota laboral por pagar.
 */
export function lineasDeLaCuotaAsumida(linea: LineaDeEventoDePlanilla): LineaPlanificada[] {
  const monto = linea.montoCentavos;
  const rol: RolDeCuenta = 'cuota_laboral_asumida_por_el_patrono';
  return [
    { rol, debe: monto, haber: 0, alternativa: { rol: 'gasto_no_deducible_de_planilla' } },
    { rol: 'cuotas_de_seguridad_social_por_pagar', llave: 'laboral', debe: 0, haber: monto },
  ];
}

/** Las naturalezas cuya partida sale de lo que dice el descuento de origen y no del tipo de la línea. */
export const NATURALEZAS_DEL_DESCUENTO_DE_ORIGEN: ReadonlySet<string> = new Set([
  'reintegro_de_descuento',
  'condonacion_aplicada',
]);
