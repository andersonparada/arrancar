import type { DependenciasDeVentas } from '../aplicacion/apoyo/ventas/dependencias-de-ventas.js';
import { CertificacionDeLaVenta } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import type { DependenciasDeVentaConCertificador } from '../aplicacion/casos-uso/ventas/registrar-venta-con-certificador.js';
import { AjustesDeFacturasEnConfiguracion } from '../infraestructura/ajustes-de-facturas-en-configuracion.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { OrdenesDeCertificacionEnMediador } from '../infraestructura/ordenes-de-certificacion-en-mediador.js';
import {
  ClientesDeFacturasDrizzle,
  EmisoresDeFacturasDrizzle,
} from '../infraestructura/persistencia/emisores-de-facturas.drizzle.js';
import { FormasCertificadorasParaVenderDrizzle } from '../infraestructura/persistencia/formas-certificadoras-para-vender.drizzle.js';
import { VentaPorCertificarDrizzle } from '../infraestructura/persistencia/venta-por-certificar.drizzle.js';

/** Lo que se revisa y se pide al vender o entregar con el certificador de la empresa (FEL-C3). */
export function certificacionDeVentas(dependencias: DependenciasDeVentas): CertificacionDeLaVenta {
  return new CertificacionDeLaVenta({
    cartera: dependencias.cartera,
    reloj: dependencias.reloj,
    ahora: dependencias.ahora,
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    ventas: new VentaPorCertificarDrizzle(),
    clientes: new ClientesDeFacturasDrizzle(),
    emisores: new EmisoresDeFacturasDrizzle(),
    ajustes: new AjustesDeFacturasEnConfiguracion(),
    ordenes: new OrdenesDeCertificacionEnMediador(),
  });
}

export function dependenciasConCertificador(dependencias: DependenciasDeVentas): DependenciasDeVentaConCertificador {
  return {
    ...dependencias,
    formas: new FormasCertificadorasParaVenderDrizzle(),
    modulosDeCertificacion: new ModulosDeLaCertificacionEnRegistro(),
    clientesDeFacturas: new ClientesDeFacturasDrizzle(),
    certificacion: certificacionDeVentas(dependencias),
  };
}
