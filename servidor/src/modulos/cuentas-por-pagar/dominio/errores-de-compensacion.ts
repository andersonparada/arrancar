import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La empresa retiene y hay facturas sin retención: se registra antes, se deja ese saldo libre o se confirma que no. */
export class RetencionPorConfirmarAlPagar extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_por_confirmar_al_pagar';

  constructor(documentos: readonly string[]) {
    super(
      `¿Le van a retener a ${documentos.join(', ')}? Si es así, registre primero la retención o deje ese saldo sin compensar; si no, confírmelo.`,
      { campo: 'confirmoSinRetencionPorPagar' },
    );
  }
}

/** La compensación solo anula su propio pago. */
export class PagoQueNoEsDeCompensacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_que_no_es_de_compensacion';

  constructor() {
    super('Ese pago no es parte de una compensación.');
  }
}
