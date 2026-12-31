import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeDevolverConCertificador } from '../aplicacion/apoyo/devoluciones-de-venta/certificada/dependencias.js';
import type { DependenciasDeDevolverVenta } from '../aplicacion/apoyo/devoluciones-de-venta/dependencias.js';
import { AjustesDeFacturasEnConfiguracion } from '../infraestructura/ajustes-de-facturas-en-configuracion.js';
import { AnulacionesDelCertificadorEnMediador } from '../infraestructura/anulaciones-del-certificador-en-mediador.js';
import { SolicitudesDeNotasEnMediador } from '../infraestructura/facturas-de-ventas-en-mediador.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import {
  ClientesDeFacturasDrizzle,
  EmisoresDeFacturasDrizzle,
} from '../infraestructura/persistencia/emisores-de-facturas.drizzle.js';
import { NotasRechazadasDrizzle } from '../infraestructura/persistencia/notas-rechazadas.drizzle.js';
import { TramitesFelDrizzle } from '../infraestructura/persistencia/tramites-fel.drizzle.js';
import { VentaPorCertificarDrizzle } from '../infraestructura/persistencia/venta-por-certificar.drizzle.js';
import { VentasConCertificadorLeidasDrizzle } from '../infraestructura/persistencia/ventas-con-certificador-leidas.drizzle.js';

/** Devolver de una venta que facturó el certificador (FEL-C11). */
export function dependenciasDeDevolverConCertificador(
  devolver: DependenciasDeDevolverVenta,
): DependenciasDeDevolverConCertificador {
  return {
    ...devolver,
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    ahora: () => new Date(),
    tramites: new TramitesFelDrizzle(),
    modulosDeCertificacion: new ModulosDeLaCertificacionEnRegistro(),
    ventasCertificadas: new VentasConCertificadorLeidasDrizzle(),
    porCertificar: new VentaPorCertificarDrizzle(),
    emisores: new EmisoresDeFacturasDrizzle(),
    clientes: new ClientesDeFacturasDrizzle(),
    ajustes: new AjustesDeFacturasEnConfiguracion(),
    anulaciones: new AnulacionesDelCertificadorEnMediador(),
    solicitudes: new SolicitudesDeNotasEnMediador(),
    certificacionesDelCertificador: new CertificacionesDeVentasDrizzle(),
    rechazadasPorLaSat: new NotasRechazadasDrizzle(),
  };
}
