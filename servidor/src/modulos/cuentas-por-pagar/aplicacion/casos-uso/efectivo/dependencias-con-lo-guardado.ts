import type { MovimientosDePagos } from '../../puertos/puertos-de-pagos.js';
import type { DineroGuardadoDeVentas, PagosPorClave } from '../../puertos/puertos-del-dinero-guardado.js';
import type { BancarizacionDelLibro, BloqueoDeBancarizacion } from '../../puertos/puertos-de-efectivo.js';
import type { DependenciasDeRegistrarPago } from '../pagos/dependencias-de-pagos.js';

/** Lo de registrar un pago, el bloqueo de bancarización y quien guarda el efectivo de las ventas. */
export interface DependenciasDePagarConLoGuardado extends DependenciasDeRegistrarPago {
  bloqueoDeBancarizacion: BloqueoDeBancarizacion;
  bancarizacionDelLibro: BancarizacionDelLibro;
  /** Para leer el pago que ya se hizo con la misma clave. */
  movimientos: MovimientosDePagos;
  porClave: PagosPorClave;
  dineroGuardado: DineroGuardadoDeVentas;
}
