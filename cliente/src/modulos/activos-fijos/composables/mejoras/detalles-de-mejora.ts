import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Mejora } from '../../servicios/mejoras.api';
import { NOMBRES_DE_CLASE_DE_MEJORA } from './edicion-de-mejora';

/** Los datos de la tarjeta de una mejora; el exceso de una nota de crédito solo aparece si lo hay. */
export function detallesDeMejora(mejora: Mejora): DetalleDeRegistro[] {
  const filas: DetalleDeRegistro[] = [
    { etiqueta: 'Clase', valor: NOMBRES_DE_CLASE_DE_MEJORA[mejora.clase] },
    { etiqueta: 'Fecha', valor: formatearFecha(mejora.fecha) },
    { etiqueta: 'Descripción', valor: mejora.descripcion, largo: true },
  ];
  if (Number(mejora.excesoContable) > 0)
    filas.push({ etiqueta: 'Exceso sobre el valor en libros', valor: formatearMonto(mejora.excesoContable) });
  if (mejora.vidaUtilRestanteContableMeses !== null)
    filas.push({ etiqueta: 'Vida restante', valor: `${mejora.vidaUtilRestanteContableMeses} meses` });
  if (mejora.estado === 'anulada')
    filas.push({ etiqueta: 'Anulada', valor: mejora.motivoDeAnulacion ?? '', largo: true });
  return filas;
}
