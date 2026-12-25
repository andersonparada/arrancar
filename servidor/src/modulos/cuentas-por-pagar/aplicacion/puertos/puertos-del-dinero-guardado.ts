import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  DevolucionDeProveedor,
  SalidaParaProveedor,
} from '../../../core/contratos/cuentas-por-pagar-dinero-guardado.contratos.js';
import type { EstadoDeUnPago } from '../../dominio/pagos.js';

/** Quien guarda el efectivo cobrado sin caja. Sus órdenes corren dentro de la transacción del pago. */
export interface DineroGuardadoDeVentas {
  /** Si la cuenta lo tiene activo. */
  estaDisponible(operador: Operador): Promise<boolean>;
  /** @throws AccesoDenegado y lo que rechace la salida (saldo, último conteo, mes cerrado, motivo). */
  sacar(operador: Operador, salida: SalidaParaProveedor): Promise<void>;
  /** Deja sin efecto lo que salió por ese pago. @throws si no lo encuentra o no coincide, y con el mes cerrado. */
  devolver(operador: Operador, devolucion: DevolucionDeProveedor): Promise<void>;
}

/** Lo que identifica un pago que ya se guardó con esa clave. */
export interface PagoConClave {
  id: string;
  hashDelContenido: string | null;
  estado: EstadoDeUnPago;
}

export interface PagosPorClave {
  /** En la transacción en curso; `null` si ningún pago de la empresa usó esa clave. */
  buscar(clave: string): Promise<PagoConClave | null>;
}
