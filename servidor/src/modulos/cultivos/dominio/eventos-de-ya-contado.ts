import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/cultivos-compras-ya-contadas.contratos.js';

/** Se marcó que una compra ya estaba en un saldo inicial: Contabilidad la saca del gasto. */
export class CompraMarcadaYaContada extends EventoDominio<EventosDominio['cultivos.compra_ya_contada']> {
  readonly nombre = 'cultivos.compra_ya_contada';

  constructor(datos: EventosDominio['cultivos.compra_ya_contada']) {
    super(datos);
  }
}

/** Se deshizo la marca: compensa a `CompraMarcadaYaContada`. */
export class CompraYaContadaDeshecha extends EventoDominio<EventosDominio['cultivos.compra_ya_contada_anulada']> {
  readonly nombre = 'cultivos.compra_ya_contada_anulada';

  constructor(datos: EventosDominio['cultivos.compra_ya_contada_anulada']) {
    super(datos);
  }
}
