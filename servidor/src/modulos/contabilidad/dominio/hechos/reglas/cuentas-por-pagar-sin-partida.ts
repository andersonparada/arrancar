import '../../../../core/contratos/cuentas-por-pagar.contratos.js';
import { fechaDeOcurrencia, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';

/**
 * Autorizar, desautorizar o anular un documento por pagar no mueve nada contable: el gasto y el pasivo se provisionan al
 * registrar el documento en el libro (U12, O-1). El hecho queda como «sin partida» para que se vea que se revisó.
 */
export class ReglaDeDocumentoPorPagarSinPartida implements ReglaDeHecho {
  readonly nombres = [
    'cuentas-por-pagar.documento_autorizado',
    'cuentas-por-pagar.documento_desautorizado',
    'cuentas-por-pagar.documento_anulado',
  ] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    return { tipo: 'sin_partida', fechaDelHecho: fechaDeOcurrencia(evento) };
  }
}
