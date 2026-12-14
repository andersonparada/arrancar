import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { FiestaLocal } from '../../servicios/fiestas-locales.api';
import { MESES } from './edicion-de-fiesta-local';

/** Cuándo cae la fiesta: «15 de agosto, todos los años» o la fecha concreta con el formato de la empresa. */
export function textoDeCuando(fiesta: Pick<FiestaLocal, 'repeticion' | 'mes' | 'dia' | 'fecha'>): string {
  if (fiesta.repeticion === 'unica') return fiesta.fecha ? formatearFecha(fiesta.fecha) : '—';
  const mes = fiesta.mes === null ? undefined : MESES[fiesta.mes - 1];
  return mes && fiesta.dia !== null ? `${fiesta.dia} de ${mes}, todos los años` : '—';
}

/** Lo que muestra la tarjeta de la fiesta además de su nombre. */
export const detallesDeFiestaLocal = (fiesta: FiestaLocal): DetalleDeRegistro[] => [
  { etiqueta: 'Localidad', valor: fiesta.localidadNombre },
  { etiqueta: 'Cuándo', valor: textoDeCuando(fiesta) },
  { etiqueta: 'Se paga', valor: fiesta.medioDia ? 'Medio día' : 'Día completo' },
];

/** Las fiestas por localidad y luego por nombre, para encontrarlas rápido. */
export function ordenarFiestas(fiestas: FiestaLocal[]): FiestaLocal[] {
  return [...fiestas].sort(
    (a, b) => a.localidadNombre.localeCompare(b.localidadNombre, 'es') || a.nombre.localeCompare(b.nombre, 'es'),
  );
}
