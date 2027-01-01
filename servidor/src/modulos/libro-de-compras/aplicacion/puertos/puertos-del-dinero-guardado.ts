import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  DineroMovidoPorCompra,
  EntradaPorCompra,
  GuardadoDeLaEmpresa,
  ReversaDePagoDeCompra,
  ReversaDeMovimientoDeCompra,
  RevisionDeSalidaParaCompra,
  SalidaParaCompra,
} from '../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';

/** El dinero guardado de las ventas, que lleva otro módulo. Con él apagado, `estadoDe` responde `null`. */
export interface DineroGuardadoDeVentas {
  estadoDe(operador: Operador, fecha: string): Promise<GuardadoDeLaEmpresa | null>;
  sacar(operador: Operador, pedido: SalidaParaCompra): Promise<DineroMovidoPorCompra>;
  revisarSalida(operador: Operador, pedido: RevisionDeSalidaParaCompra): Promise<DineroMovidoPorCompra>;
  devolver(operador: Operador, pedido: ReversaDePagoDeCompra): Promise<ReversaDeMovimientoDeCompra>;
  entrar(operador: Operador, pedido: EntradaPorCompra): Promise<DineroMovidoPorCompra>;
  anularEntrada(operador: Operador, pedido: ReversaDePagoDeCompra): Promise<ReversaDeMovimientoDeCompra>;
  /** Toma el candado del dinero hasta que termine la transacción. */
  tomarTurno(operador: Operador): Promise<void>;
}

/** Desde cuándo lleva la empresa su contabilidad; `null` si no la lleva o no ha empezado. */
export interface InicioDeLaContabilidad {
  fecha(operador: Operador): Promise<string | null>;
}

/** Los permisos de otro módulo que un pago necesita además del de su ruta. */
export interface PermisosDelOperador {
  tiene(operador: Operador, permiso: string): Promise<boolean>;
}
