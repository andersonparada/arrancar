import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { TITULOS_DE_MEDIDA } from './medidas';
import { rangoDeMeses } from './meses';
import type { Seccion } from './filas';
import type { Presupuesto } from '../../servicios/presupuestos.api';

/** Lo que va a quedar aprobado, antes de confirmarlo. */
export function resumenDeAprobacion(presupuesto: Presupuesto, secciones: readonly Seccion[], aMedias: boolean): string {
  const totales = secciones.map((s) => `${TITULOS_DE_MEDIDA[s.mide]}: ${formatearMonto(s.total)}`).join('; ');
  const aviso = aMedias
    ? 'OJO: lo que está en el formulario «Agregar» no se ha guardado y no entra; cancele si quiere guardarlo antes. '
    : '';
  return (
    aviso +
    `«${presupuesto.nombre}», de ${rangoDeMeses(presupuesto.mesInicial, presupuesto.meses)}. ${totales}. ` +
    'Después ya no se reescribe: solo se amplía, se reduce o se traslada.'
  );
}
