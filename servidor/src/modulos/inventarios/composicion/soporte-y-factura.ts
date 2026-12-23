import { CompletarSoporteDeAjuste } from '../aplicacion/casos-uso/soporte-y-factura/completar-soporte-de-ajuste.js';
import { ConsultarDebitoFiscal } from '../aplicacion/casos-uso/soporte-y-factura/consultar-debito-fiscal.js';
import type { DependenciasDeSoporteYFactura } from '../aplicacion/casos-uso/soporte-y-factura/dependencias.js';
import { SoporteYFacturaControlador } from '../http/soporte-y-factura.controlador.js';
import { rutasSoporteYFactura } from '../http/soporte-y-factura.rutas.js';
import { ArchivosDeSoporteDrizzle } from '../infraestructura/persistencia/archivos-de-soporte.drizzle.js';
import { RepositorioDeSoporteYFacturaDrizzle } from '../infraestructura/persistencia/soporte-y-factura.drizzle.js';
import { dependenciasDeAjustes } from './ajustes.js';

/** Raíz de composición del soporte y la factura de los faltantes aprobados (INV-SF). */
export function rutasDeSoporteYFactura() {
  const dependencias: DependenciasDeSoporteYFactura = {
    ...dependenciasDeAjustes(),
    soporteYFactura: new RepositorioDeSoporteYFacturaDrizzle(),
    archivos: new ArchivosDeSoporteDrizzle(),
  };
  return rutasSoporteYFactura(
    new SoporteYFacturaControlador({
      completar: new CompletarSoporteDeAjuste(dependencias),
      debitoFiscal: new ConsultarDebitoFiscal(dependencias),
    }),
  );
}
