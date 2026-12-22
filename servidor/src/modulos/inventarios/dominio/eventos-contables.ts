import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  DatosDeDevolucionDeObraDeInventario,
  DatosDeDevolucionDeVenta,
  DatosDeSaldoInicialDeInventario,
  DatosDeSalidaPorVenta,
} from '../../core/contratos/inventarios-contabilidad.contratos.js';

/** Salió mercadería vendida. */
export class SalidaPorVentaRegistrada extends EventoDominio<DatosDeSalidaPorVenta> {
  readonly nombre = 'inventarios.salida_por_venta';

  constructor(datos: DatosDeSalidaPorVenta) {
    super(datos);
  }
}

/** Volvió mercadería de una venta. */
export class DevolucionDeVentaRegistrada extends EventoDominio<DatosDeDevolucionDeVenta> {
  readonly nombre = 'inventarios.devolucion_de_venta';

  constructor(datos: DatosDeDevolucionDeVenta) {
    super(datos);
  }
}

/** Volvió mercadería de una obra a su bodega. */
export class DevolucionDeObraRegistrada extends EventoDominio<DatosDeDevolucionDeObraDeInventario> {
  readonly nombre = 'inventarios.devolucion_de_obra';

  constructor(datos: DatosDeDevolucionDeObraDeInventario) {
    super(datos);
  }
}

/** Se anotó un renglón de saldo inicial. */
export class SaldoInicialRegistrado extends EventoDominio<DatosDeSaldoInicialDeInventario> {
  readonly nombre = 'inventarios.saldo_inicial_registrado';

  constructor(datos: DatosDeSaldoInicialDeInventario) {
    super(datos);
  }
}

/** Se corrigió un renglón de saldo inicial: uno nuevo reemplaza al anterior. */
export class SaldoInicialCorregido extends EventoDominio<DatosDeSaldoInicialDeInventario> {
  readonly nombre = 'inventarios.saldo_inicial_corregido';

  constructor(datos: DatosDeSaldoInicialDeInventario) {
    super(datos);
  }
}

/** Se quitó un renglón de saldo inicial. */
export class SaldoInicialEliminado extends EventoDominio<DatosDeSaldoInicialDeInventario> {
  readonly nombre = 'inventarios.saldo_inicial_eliminado';

  constructor(datos: DatosDeSaldoInicialDeInventario) {
    super(datos);
  }
}
