import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  CargoDeDepreciacion,
  MotivoDeNoCarga,
  PropuestaDeCargos,
} from '../../servicios/cargos-de-depreciacion.api';
import { nombreDelMes } from '../repartos/detalles-de-reparto';
import { totalACargar, type EdicionDeCargos } from './edicion-de-cargos';

/** Por qué un activo no se puede cargar todavía y qué hacer. */
export const MOTIVOS_DE_NO_CARGA: Record<Exclude<MotivoDeNoCarga, null>, string> = {
  mes_sin_cerrar: 'Activos fijos todavía no cerró la depreciación de este mes. Ciérrela allá y vuelva.',
  sin_depreciacion: 'No tiene depreciación en este mes.',
  ya_cargada: 'Ya se cargó completa en este mes.',
  campana_ya_cargada:
    'Una plantación tiene un solo destino (su campaña) y ya tiene un cargo parcial. Para cargarla completa, anule ese cargo y cárguela de nuevo.',
  campana_no_abierta_en_el_mes:
    'No hay una campaña abierta de esta plantación en ese mes: la depreciación queda como gasto.',
};

/** El título de la tarjeta de un cargo. */
export const tituloDeCargo = (cargo: Pick<CargoDeDepreciacion, 'activoCodigo' | 'activoDescripcion'>): string =>
  `${cargo.activoCodigo} · ${cargo.activoDescripcion}`;

/** Lo que muestra la tarjeta de un cargo. */
export function resumenDeCargo(cargo: CargoDeDepreciacion, localidad: string): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Mes', valor: nombreDelMes(cargo.mes) },
    { etiqueta: 'Localidad', valor: localidad },
    { etiqueta: 'Cargado a', valor: cargo.cicloCodigo ?? 'Bolsa común de la localidad' },
    { etiqueta: 'Monto', valor: formatearMonto(cargo.monto) },
    { etiqueta: 'Rubro', valor: cargo.rubroNombre },
    { etiqueta: 'Fecha contable', valor: formatearFecha(cargo.fecha) },
    { etiqueta: 'Forma', valor: cargo.forma === 'automatica' ? 'Lo que faltaba del mes' : 'Monto escrito a mano' },
  ];
  if (cargo.estado === 'anulado')
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: cargo.motivoDeAnulacion ?? '—', largo: true });
  return detalles;
}

/** Lo que se le dice al operador antes de anular un cargo. */
export function resumenDeAnulacionDeCargo(cargo: CargoDeDepreciacion): string {
  const destino = cargo.cicloCodigo
    ? `el costo del ciclo ${cargo.cicloCodigo} baja en ese monto (el ciclo debe seguir abierto)`
    : 'el saldo de la bolsa común sube en ese monto (si ya se repartió ese mes, anule primero el reparto)';
  return (
    `Se deshace el cargo de ${formatearMonto(cargo.monto)} de ${tituloDeCargo(cargo)}: ${destino}. ` +
    'No se borra: sigue en el historial con su motivo, y la depreciación del mes queda pendiente de cargar otra vez.'
  );
}

/** Lo que se le dice al operador antes de cargar: cuánto, de cuántos activos y de qué mes. */
export function resumenAntesDeCargar(edicion: EdicionDeCargos, propuesta: PropuestaDeCargos): string {
  const total = totalACargar(edicion, propuesta) / 100;
  const activos = propuesta.renglones.filter((renglon) => edicion.decisiones[renglon.activoFijoId]?.incluir).length;
  return (
    `Se cargarán ${formatearMonto(total.toFixed(2))} de la depreciación de ${nombreDelMes(edicion.mes)} ` +
    `(${activos} activo(s)). Podrá anular cada cargo si se equivoca.`
  );
}
