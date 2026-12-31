/** Lo que se hace con la venta cuya factura rechazó la SAT, además de sustituirla (FEL-C18A). */
import { duenosDeEmpresas } from '../../core/autorizacion/contexto.js';
import { AbrirConstanciaDelCierre } from '../aplicacion/casos-uso/ventas/abrir-constancia-del-cierre.js';
import { CerrarSinFactura } from '../aplicacion/casos-uso/ventas/cerrar-sin-factura.js';
import { RegistrarSustitutaExterna } from '../aplicacion/casos-uso/ventas/registrar-sustituta-externa.js';
import type { DependenciasDeRechazada } from '../aplicacion/apoyo/ventas/rechazada/rechazada-por-resolver.js';
import type { DependenciasDeVentas } from '../aplicacion/apoyo/ventas/dependencias-de-ventas.js';
import { FacturasDeVentasEnMediador } from '../infraestructura/facturas-de-ventas-en-mediador.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { OrdenesDeCertificacionEnMediador } from '../infraestructura/ordenes-de-certificacion-en-mediador.js';
import { OrdenesDeFacturaEnMediador } from '../infraestructura/ordenes-de-facturas-en-mediador.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import { CierresSinFacturaDrizzle } from '../infraestructura/persistencia/cierres-sin-factura.drizzle.js';
import { NotasDeVentaDrizzle } from '../infraestructura/persistencia/notas-de-venta.drizzle.js';
import { RepositorioDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones-de-venta.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { TramitesFelDrizzle } from '../infraestructura/persistencia/tramites-fel.drizzle.js';
import { VentasQueSeCertificanDrizzle } from '../infraestructura/persistencia/ventas-que-se-certifican.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { revisionDelMes } from './certificacion-de-ventas.js';

export const dependenciasDeRechazada = (): DependenciasDeRechazada => ({
  ventas: new VentasQueSeCertificanDrizzle(),
  facturas: new FacturasDeVentasEnMediador(),
  solicitudes: new OrdenesDeCertificacionEnMediador(),
});

export function casosDeRechazada(dependencias: DependenciasDeVentas) {
  const { guardia, auditoria, reloj, permisosDeUsuario, consultas, cartera, autorizaciones } = dependencias;
  const comunes = { ...dependenciasDeRechazada(), guardia, auditoria, consultas, cartera };
  const modulos = new ModulosDeLaCertificacionEnRegistro();
  const [cierres, { documentos }] = [new CierresSinFacturaDrizzle(), dependenciasCompartidas()];
  return {
    registrarSustitutaExterna: new RegistrarSustitutaExterna({
      ...comunes,
      ...{ reloj, permisosDeUsuario, modulos },
      mes: revisionDelMes(),
      notas: new NotasDeVentaDrizzle(),
      tramites: new TramitesFelDrizzle(),
      devolucionesDeVenta: new RepositorioDeDevolucionesDeVentaDrizzle(),
      libro: new OrdenesDeFacturaEnMediador(),
      documentosDeCartera: new RepositorioDeDocumentosDrizzle(),
      certificaciones: new CertificacionesDeVentasDrizzle(),
    }),
    cerrarSinFactura: new CerrarSinFactura({
      ...comunes,
      ...{ modulos, documentos, autorizaciones, cierres },
      duenos: duenosDeEmpresas,
    }),
    constanciaDelCierre: new AbrirConstanciaDelCierre({ guardia, cierres, documentos }),
  };
}
