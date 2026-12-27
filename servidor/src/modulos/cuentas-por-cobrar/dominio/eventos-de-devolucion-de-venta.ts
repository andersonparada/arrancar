import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  DevolucionDeVentaAnulada as DatosDeAnulacion,
  DevolucionDeVentaRegistrada as DatosDeDevolucion,
} from '../../core/contratos/cuentas-por-cobrar-devoluciones-de-venta.contratos.js';

export class DevolucionDeVentaRegistrada extends EventoDominio<DatosDeDevolucion> {
  readonly nombre = 'cuentas-por-cobrar.devolucion_de_venta_registrada';
  constructor(datos: DatosDeDevolucion) {
    super(datos);
  }
}

export class DevolucionDeVentaAnulada extends EventoDominio<DatosDeAnulacion> {
  readonly nombre = 'cuentas-por-cobrar.devolucion_de_venta_anulada';
  constructor(datos: DatosDeAnulacion) {
    super(datos);
  }
}
