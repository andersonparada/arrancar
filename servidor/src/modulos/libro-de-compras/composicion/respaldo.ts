import { RegistrarFacturaDeRecibo } from '../aplicacion/casos-uso/respaldo/registrar-factura-de-recibo.js';
import { RespaldoControlador } from '../http/respaldo.controlador.js';
import { rutasDeRespaldo } from '../http/respaldo.rutas.js';
import { dependenciasDeDocumentos } from './documentos.js';

/** Raíz de composición de «Ya me dieron la factura»: usa las mismas piezas que registrar un documento. */
export function rutasDeRespaldoComponidas() {
  const dependencias = dependenciasDeDocumentos();
  return rutasDeRespaldo(new RespaldoControlador(new RegistrarFacturaDeRecibo(dependencias)));
}
