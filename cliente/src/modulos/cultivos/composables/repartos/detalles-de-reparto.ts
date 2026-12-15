import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { BaseDeReparto, PropuestaDeReparto, Reparto } from '../../servicios/repartos.api';
import { hayCorreccion, noAbsorbidoCon, type EdicionDeReparto } from './edicion-de-reparto';

export const NOMBRES_DE_BASE: Record<BaseDeReparto, string> = {
  superficie_util_por_dias: 'Superficie útil por días',
  solo_sembrado: 'Solo lo sembrado',
  manual: 'Corregido a mano',
};

/** El mes con palabras: «noviembre de 2026». Acepta «2026-11» o «2026-11-01». */
export function nombreDelMes(mes: string): string {
  const fecha = new Date(`${mes.slice(0, 7)}-01T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return mes;
  return fecha.toLocaleDateString('es-GT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** El título de la tarjeta de un reparto. */
export const tituloDeReparto = (reparto: Pick<Reparto, 'mes' | 'deCierre'>): string =>
  `${reparto.deCierre ? 'Reparto de cierre' : 'Reparto'} de ${nombreDelMes(reparto.mes)}`;

/** Lo que muestra la tarjeta de un reparto. */
export function resumenDeReparto(reparto: Reparto, localidad: string): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Localidad', valor: localidad },
    { etiqueta: 'Fecha contable', valor: formatearFecha(reparto.fecha) },
    { etiqueta: 'Repartido', valor: formatearMonto(reparto.monto) },
    { etiqueta: 'Rubro', valor: reparto.rubroNombre },
    { etiqueta: 'Base', valor: NOMBRES_DE_BASE[reparto.base] },
    { etiqueta: 'A gasto (no absorbido)', valor: formatearMonto(reparto.montoNoAbsorbido) },
  ];
  if (reparto.lineas.length) {
    const ciclos = reparto.lineas.map((linea) => `${linea.cicloCodigo}: ${formatearMonto(linea.monto)}`);
    detalles.push({ etiqueta: 'Ciclos', valor: ciclos.join(' · '), largo: true });
  }
  if (reparto.estado === 'anulado')
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: reparto.motivoDeAnulacion ?? '—', largo: true });
  return detalles;
}

/** Lo que se le dice al operador antes de anular un reparto. */
export function resumenDeAnulacionDeReparto(reparto: Reparto): string {
  const ciclos = reparto.lineas.length ? ` a ${reparto.lineas.length} ciclo(s)` : '';
  return (
    `Se deshace el ${tituloDeReparto(reparto).toLowerCase()}: los ${formatearMonto(reparto.monto)} que se cargaron` +
    `${ciclos} vuelven a la bolsa común para repartirlos de nuevo. Los ciclos deben seguir abiertos. ` +
    'No se borra: sigue en el historial con su motivo.'
  );
}

/** Lo que se le dice al operador antes de repartir: cuánto, a quiénes y cuánto va a gasto. */
export function resumenAntesDeRepartir(edicion: EdicionDeReparto, propuesta: PropuestaDeReparto): string {
  const sinAbsorber = noAbsorbidoCon(propuesta, edicion.montos) ?? '0';
  const mes = nombreDelMes(edicion.mes);
  const cantidad = propuesta.lineas.length;
  if (edicion.deCierre || cantidad === 0)
    return `Se repartirán ${formatearMonto(propuesta.monto)} de ${mes}: todo va a gasto del período, porque no hay ciclos que lo absorban.`;
  const manual = hayCorreccion(propuesta, edicion.montos) ? ' (con sus correcciones)' : '';
  return (
    `Se repartirán ${formatearMonto(propuesta.monto)} de ${mes} entre ${cantidad} ciclo(s)${manual}. ` +
    `${formatearMonto(sinAbsorber)} no los absorbe ningún ciclo y van a gasto. Podrá anular el reparto si se equivoca.`
  );
}
