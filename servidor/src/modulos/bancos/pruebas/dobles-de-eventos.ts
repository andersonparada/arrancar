import { PublicadorEventosEnMemoria, RelojFijo } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { ConceptosDeMovimientos } from '../aplicacion/conceptos-de-movimientos.js';
import { EventosDeMovimientos } from '../aplicacion/eventos-de-movimientos.js';

/** Quien publica los eventos de movimientos con un publicador en memoria (`publicador`) para revisar lo publicado. */
export function eventosDePrueba(conceptos: ConceptosDeMovimientos, reloj = new RelojFijo()) {
  const publicador = new PublicadorEventosEnMemoria();
  return { publicador, eventos: new EventosDeMovimientos(publicador, conceptos, reloj) };
}
