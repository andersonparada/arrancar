import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { ReferenciaParaElegir } from '../../servicios/referencias-de-cajas.api';

const SIN_ELEGIR: OpcionDeRegistro = { valor: null, texto: 'Sin elegir' };

/** Las localidades o bodegas activas por nombre; la que ya tiene la caja se conserva aunque esté inactiva. */
export function opcionesDeReferencias(
  referencias: ReferenciaParaElegir[],
  actualId: string | null,
): OpcionDeRegistro[] {
  const opciones = referencias
    .filter((referencia) => referencia.activo || referencia.id === actualId)
    .map((referencia) => ({
      valor: referencia.id,
      texto: referencia.activo ? referencia.nombre : `${referencia.nombre} (inactiva)`,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [SIN_ELEGIR, ...opciones];
}
