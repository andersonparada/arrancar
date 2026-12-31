import type { DependenciasDeVentas } from '../aplicacion/apoyo/ventas/dependencias-de-ventas.js';
import { CertificacionDeLaVenta } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import type { DependenciasDeCorregirFactura } from '../aplicacion/casos-uso/ventas/corregir-factura.js';
import type { DependenciasDeSustituirFactura } from '../aplicacion/casos-uso/ventas/sustituir-factura.js';
import { FacturasDeVentasEnMediador } from '../infraestructura/facturas-de-ventas-en-mediador.js';
import { NotasDeVentaDrizzle } from '../infraestructura/persistencia/notas-de-venta.drizzle.js';
import { TramitesFelDrizzle } from '../infraestructura/persistencia/tramites-fel.drizzle.js';
import type { DependenciasDeVentaConCertificador } from '../aplicacion/casos-uso/ventas/registrar-venta-con-certificador.js';
import { RegistrarVentaCertificada } from '../aplicacion/casos-uso/ventas/registrar-venta-certificada.js';
import { OrdenesDeFacturaEnMediador } from '../infraestructura/ordenes-de-facturas-en-mediador.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { VentasQueSeCertificanDrizzle } from '../infraestructura/persistencia/ventas-que-se-certifican.drizzle.js';
import { AjustesDeFacturasEnConfiguracion } from '../infraestructura/ajustes-de-facturas-en-configuracion.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { OrdenesDeCertificacionEnMediador } from '../infraestructura/ordenes-de-certificacion-en-mediador.js';
import {
  ClientesDeFacturasDrizzle,
  EmisoresDeFacturasDrizzle,
} from '../infraestructura/persistencia/emisores-de-facturas.drizzle.js';
import { FormasCertificadorasParaVenderDrizzle } from '../infraestructura/persistencia/formas-certificadoras-para-vender.drizzle.js';
import { VentaPorCertificarDrizzle } from '../infraestructura/persistencia/venta-por-certificar.drizzle.js';

/** Lo que hace la cartera cuando Factura electrónica resuelve la solicitud de una venta (FEL-C4). */
export function registroDeVentasCertificadas(dependencias: DependenciasDeVentas): RegistrarVentaCertificada {
  return new RegistrarVentaCertificada({
    guardia: dependencias.guardia,
    cartera: dependencias.cartera,
    publicadorDeEventos: dependencias.publicadorDeEventos,
    correlativos: dependencias.correlativos,
    paraVender: dependencias.paraVender,
    ventas: new VentasQueSeCertificanDrizzle(),
    porCertificar: new VentaPorCertificarDrizzle(),
    facturas: new OrdenesDeFacturaEnMediador(),
    documentosDeCartera: new RepositorioDeDocumentosDrizzle(),
    certificaciones: new CertificacionesDeVentasDrizzle(),
    sustituciones: new VentasQueSeCertificanDrizzle(),
    libro: new OrdenesDeFacturaEnMediador(),
  });
}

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

/** Lo que se mira antes de emitir en un mes posterior al de la entrega (FEL-C18A). */
export const revisionDelMes = () => ({
  porCertificar: new VentaPorCertificarDrizzle(),
  revision: new OrdenesDeFacturaEnMediador(),
  cargos: new ConsultasDeDocumentosDrizzle(),
});

/** Volver a pedir la factura de una venta sin certificar (FEL-C5). */
export function dependenciasDeCorreccion(dependencias: DependenciasDeVentas): DependenciasDeCorregirFactura {
  return {
    guardia: dependencias.guardia,
    auditoria: dependencias.auditoria,
    reloj: dependencias.reloj,
    consultas: dependencias.consultas,
    cartera: dependencias.cartera,
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    ventas: new VentasQueSeCertificanDrizzle(),
    ajustes: new AjustesDeFacturasEnConfiguracion(),
    solicitudes: new OrdenesDeCertificacionEnMediador(),
    certificacion: certificacionDeVentas(dependencias),
    mes: revisionDelMes(),
  };
}

/** Emitir la factura que sustituye a la que la SAT rechazó (FEL-C13). */
export function dependenciasDeSustituir(dependencias: DependenciasDeVentas): DependenciasDeSustituirFactura {
  return {
    ...{ guardia: dependencias.guardia, auditoria: dependencias.auditoria, reloj: dependencias.reloj },
    consultas: dependencias.consultas,
    cartera: dependencias.cartera,
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    ventas: new VentasQueSeCertificanDrizzle(),
    ajustes: new AjustesDeFacturasEnConfiguracion(),
    facturas: new FacturasDeVentasEnMediador(),
    solicitudes: new OrdenesDeCertificacionEnMediador(),
    certificacion: certificacionDeVentas(dependencias),
    notas: new NotasDeVentaDrizzle(),
    tramites: new TramitesFelDrizzle(),
    mes: revisionDelMes(),
  };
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
