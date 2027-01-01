import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

const cuantos = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

export class CuentasPorPagarConPendientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuentas_por_pagar_con_pendientes';
  constructor(abiertos: number) {
    super(
      `Esta empresa tiene ${cuantos(abiertos, 'factura, contraseña o pago abierto', 'facturas, contraseñas o pagos abiertos')} en Cuentas por pagar. Ciérrelos primero.`,
    );
  }
}

export class ComprasSinPagar extends ReglaDeNegocioInfringida {
  readonly codigo = 'compras_sin_pagar';
  constructor(facturas: number) {
    super(`Hay ${cuantos(facturas, 'factura sin pagar', 'facturas sin pagar')}. Anote primero su pago.`);
  }
}
