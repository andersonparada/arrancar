import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { ConceptosDeMovimientos } from '../aplicacion/conceptos-de-movimientos.js';
import { EventosDeMovimientos } from '../aplicacion/eventos-de-movimientos.js';

/** Quien publica a Contabilidad lo que pasa con los movimientos sin origen, dentro de la transacción del hecho. */
export function eventosDeMovimientos(conceptos: ConceptosDeMovimientos): EventosDeMovimientos {
  const { publicadorDeEventos, reloj } = dependenciasCompartidas();
  return new EventosDeMovimientos(publicadorDeEventos, conceptos, reloj);
}
