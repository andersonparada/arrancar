import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Turno } from '../../servicios/turnos.api';

/** «Turno 12/2026», o «Turno 12» si la numeración no se reinicia cada año (año 0). */
export const tituloDeTurno = ({ numero, anioDeNumero }: Pick<Turno, 'numero' | 'anioDeNumero'>): string =>
  anioDeNumero ? `Turno ${numero}/${anioDeNumero}` : `Turno ${numero}`;

/** Lo que muestra la tarjeta del turno, ya con formato. */
export function detallesDeTurno(turno: Turno): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Caja', valor: turno.cajaNombre },
    { etiqueta: 'Responsable', valor: turno.responsable },
    { etiqueta: 'Fecha de operación', valor: formatearFecha(turno.fechaDeOperacion) },
    { etiqueta: 'Abierto', valor: formatearFechaHora(turno.abiertoEn) },
    { etiqueta: 'Fondo inicial', valor: formatearMonto(turno.fondoInicial) },
  ];
  if (turno.cerradoEn) detalles.push({ etiqueta: 'Cerrado', valor: formatearFechaHora(turno.cerradoEn) });
  return detalles;
}
