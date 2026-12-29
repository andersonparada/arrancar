import '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { DestinoDelDineroDeUnCobro } from '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';

export const RECURSO_DE_VENTAS = 'cuentas-por-cobrar.ventas';

/** A qué cuenta entra el dinero según dónde quedó; la tarjeta y lo que no es dinero todavía no tienen partida. */
const ROL_DEL_DESTINO: Partial<Record<DestinoDelDineroDeUnCobro, RolDeCuenta>> = {
  caja: 'caja_de_ventas',
  valores_por_depositar: 'valores_por_depositar',
  banco: 'banco_sin_modulo',
};

export const rolDelDinero = (destino: DestinoDelDineroDeUnCobro): RolDeCuenta | null =>
  ROL_DEL_DESTINO[destino] ?? null;

/** Lo cobrado en una venta que se certifica desde la venta: la tarjeta sí queda, por liquidar (contador, C6). */
export const rolDelDineroAlCertificar = (destino: DestinoDelDineroDeUnCobro): RolDeCuenta | null =>
  destino === 'tarjeta_por_liquidar' ? 'tarjeta_por_liquidar' : rolDelDinero(destino);
