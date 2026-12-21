import { type usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import { textosDeAvisos } from '../pagos/textos-de-pagos';

/** Muestra lo que el servidor avisa sin bloquear (condonación, registro y pago por la misma persona…), uno por uno. */
export function mostrarAdvertencias(
  avisos: ReturnType<typeof usarAvisos>,
  ...listas: (AvisoDePago[] | undefined)[]
): void {
  const todas = listas.flatMap((lista) => lista ?? []);
  for (const texto of textosDeAvisos(todas)) avisos.info(texto);
}
