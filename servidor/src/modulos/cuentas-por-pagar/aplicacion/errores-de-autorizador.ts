import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';

/**
 * Con la aprobación de Bancos encendida para el pago, quien autorizó la factura no registra su pago: una persona autoriza y
 * otra paga (diseño de aprobaciones §3.8). Es 403 porque lo que falta es otra persona, no un permiso.
 */
export class AutorizadorNoPaga extends AccesoDenegado {
  override readonly codigo = 'autorizador_no_paga';

  constructor(etiqueta: string) {
    super(
      `Usted autorizó la factura ${etiqueta}: el pago lo registra otra persona (la aprobación de Bancos está encendida).`,
    );
  }
}
