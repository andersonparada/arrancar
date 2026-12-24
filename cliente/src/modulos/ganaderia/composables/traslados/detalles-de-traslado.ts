import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Traslado } from '../../servicios/traslados.api';

/** El número del traslado con su año, como se cita: `3/2026`. */
export const numeroDeTraslado = (traslado: Pick<Traslado, 'numero' | 'anioDeNumero'>): string =>
  numeroConAnio(traslado.numero, traslado.anioDeNumero, '/');

/** Un nombre de finca; nulo cuando el operador no la ve (solo ve la otra punta del traslado). */
const nombreDeFinca = (nombre: string | null) => nombre ?? 'Otra finca';

/** De dónde a dónde: «La Loma → El Río, potrero P-3». */
export function rutaDelTraslado(traslado: Traslado): string {
  const destino = traslado.parcelaDeDestinoNombre
    ? `${nombreDeFinca(traslado.localidadDeDestinoNombre)}, potrero ${traslado.parcelaDeDestinoNombre}`
    : nombreDeFinca(traslado.localidadDeDestinoNombre);
  return `${nombreDeFinca(traslado.localidadDeOrigenNombre)} → ${destino}`;
}

/** Lo que muestra la tarjeta del traslado. */
export function detallesDeTraslado(traslado: Traslado): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha', valor: formatearFecha(traslado.fecha) },
    { etiqueta: 'Cabezas', valor: String(traslado.cabezas) },
    { etiqueta: 'De → a', valor: rutaDelTraslado(traslado), largo: true },
  ];
  if (traslado.loteNombre) detalles.push({ etiqueta: 'Lote', valor: traslado.loteNombre });
  if (traslado.guiaDeMovilizacion) detalles.push({ etiqueta: 'Guía', valor: traslado.guiaDeMovilizacion });
  else if (traslado.clase === 'entre_fincas') detalles.push({ etiqueta: 'Guía', valor: 'Falta anotarla' });
  if (traslado.estado === 'anulado' && traslado.motivoDeAnulacion)
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: traslado.motivoDeAnulacion, largo: true });
  return detalles;
}
