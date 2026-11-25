import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { UsoDeLaParcela } from '../../servicios/usos.api';

/** El período en palabras: «Desde 01/01/2024 hasta 28/02/2025» o «Desde 01/03/2025 (vigente)». */
export function periodoDelUso(uso: Pick<UsoDeLaParcela, 'desde' | 'hasta'>): string {
  const desde = `Desde ${formatearFecha(uso.desde)}`;
  return uso.hasta === null ? `${desde} (vigente)` : `${desde} hasta ${formatearFecha(uso.hasta)}`;
}

/** Lo que muestra cada período de la línea de tiempo además de su fecha; lo vacío no se muestra. */
export function detallesDeUso(uso: UsoDeLaParcela): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (uso.licenciaInab) detalles.push({ etiqueta: 'Licencia del INAB', valor: formatearTexto(uso.licenciaInab) });
  if (uso.contratoId) detalles.push({ etiqueta: 'Origen', valor: 'Abierto por un contrato de tenencia' });
  if (uso.observaciones) {
    detalles.push({ etiqueta: 'Observaciones', valor: formatearTexto(uso.observaciones), largo: true });
  }
  return detalles;
}
