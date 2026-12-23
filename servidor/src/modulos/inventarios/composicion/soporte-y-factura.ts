import { CompletarSoporteDeAjuste } from '../aplicacion/casos-uso/soporte-y-factura/completar-soporte-de-ajuste.js';
import { AnotarSoportePorAprobar } from '../aplicacion/casos-uso/soporte-y-factura/anotar-soporte-por-aprobar.js';
import { CorregirLineaDeAjuste } from '../aplicacion/casos-uso/soporte-y-factura/corregir-linea-de-ajuste.js';
import { CorregirSoporteDeFaltante } from '../aplicacion/casos-uso/soporte-y-factura/corregir-soporte-de-faltante.js';
import { DejarFaltanteSinSoporte } from '../aplicacion/casos-uso/soporte-y-factura/dejar-faltante-sin-soporte.js';
import { GuardarArchivoDeSoporte } from '../aplicacion/casos-uso/soporte-y-factura/guardar-archivo-de-soporte.js';
import { AnotarFacturaDeFaltantes } from '../aplicacion/casos-uso/soporte-y-factura/anotar-factura-de-faltantes.js';
import { IndicarQueNoSeFactura } from '../aplicacion/casos-uso/soporte-y-factura/indicar-que-no-se-factura.js';
import { ConsultarDebitoFiscal } from '../aplicacion/casos-uso/soporte-y-factura/consultar-debito-fiscal.js';
import type { DependenciasDeSoporteYFactura } from '../aplicacion/casos-uso/soporte-y-factura/dependencias.js';
import { SoporteYFacturaControlador } from '../http/soporte-y-factura.controlador.js';
import { rutasSoporteYFactura } from '../http/soporte-y-factura.rutas.js';
import { ArchivosDeSoporteDrizzle } from '../infraestructura/persistencia/archivos-de-soporte.drizzle.js';
import { dependenciasDeAjustes } from './ajustes.js';

/** Raíz de composición del soporte y la factura de los faltantes aprobados (INV-SF). */
export function rutasDeSoporteYFactura() {
  const dependencias: DependenciasDeSoporteYFactura = {
    ...dependenciasDeAjustes(),
    archivos: new ArchivosDeSoporteDrizzle(),
  };
  return rutasSoporteYFactura(
    new SoporteYFacturaControlador({
      completar: new CompletarSoporteDeAjuste(dependencias),
      debitoFiscal: new ConsultarDebitoFiscal(dependencias),
      guardarArchivo: new GuardarArchivoDeSoporte(dependencias),
      corregirSoporte: new CorregirSoporteDeFaltante(dependencias),
      dejarSinSoporte: new DejarFaltanteSinSoporte(dependencias),
      anotarFactura: new AnotarFacturaDeFaltantes(dependencias),
      noSeFactura: new IndicarQueNoSeFactura(dependencias),
      corregirLinea: new CorregirLineaDeAjuste(dependencias),
      anotarSoporte: new AnotarSoportePorAprobar(dependencias),
    }),
  );
}
