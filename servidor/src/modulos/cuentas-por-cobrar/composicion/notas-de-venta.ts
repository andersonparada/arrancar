import { NotasRechazadasDrizzle } from '../infraestructura/persistencia/notas-rechazadas.drizzle.js';
import type { FastifyPluginAsync } from 'fastify';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeNotasDeVenta } from '../aplicacion/apoyo/notas-de-venta/dependencias.js';
import { ConfirmarNotaDeVenta } from '../aplicacion/casos-uso/notas-de-venta/confirmar-nota-de-venta.js';
import {
  ConsultarNotasDeVenta,
  DescargarNotaDeVenta,
} from '../aplicacion/casos-uso/notas-de-venta/consultar-notas-de-venta.js';
import { PedirNotaDeVenta, RevisarNotaDeVenta } from '../aplicacion/casos-uso/notas-de-venta/pedir-nota-de-venta.js';
import { rutasDeNotasDeVenta } from '../http/notas-de-venta.rutas.js';
import { AjustesDeFacturasEnConfiguracion } from '../infraestructura/ajustes-de-facturas-en-configuracion.js';
import { FacturasDeLasNotasEnMediador } from '../infraestructura/facturas-de-las-notas-en-mediador.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { OrdenesDeFacturaEnMediador } from '../infraestructura/ordenes-de-facturas-en-mediador.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import {
  ClientesDeFacturasDrizzle,
  EmisoresDeFacturasDrizzle,
} from '../infraestructura/persistencia/emisores-de-facturas.drizzle.js';
import {
  ConceptosDeIngresoActivosDrizzle,
  NotasDeVentaDrizzle,
} from '../infraestructura/persistencia/notas-de-venta.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { SaldosDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/saldos-de-devoluciones-de-venta.drizzle.js';
import { NotasSobreLaFacturaDrizzle } from '../infraestructura/persistencia/notas-sobre-la-factura.drizzle.js';
import { RepositorioDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones-de-venta.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { TramitesFelDrizzle } from '../infraestructura/persistencia/tramites-fel.drizzle.js';
import { VentaPorCertificarDrizzle } from '../infraestructura/persistencia/venta-por-certificar.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';
import { dependenciasDeIntereses } from './intereses.js';

const cartera = () => ({
  documentos: new RepositorioDeDocumentosDrizzle(),
  consultasDeDocumentos: new ConsultasDeDocumentosDrizzle(),
  saldoMarcado: new SaldosDeDevolucionesDeVentaDrizzle(),
});

const segundaPersona = () => ({
  autorizaciones: new AutorizacionesDeCajaDrizzle(),
  accesos: new ConsultasDeAccesosACajasDrizzle(),
  autorizantes: new ConsultasDeAutorizantesDrizzle(),
});

const notasGuardadas = () => ({
  notas: new NotasDeVentaDrizzle(),
  rechazadasPorLaSat: new NotasRechazadasDrizzle(),
});

function dependencias(): DependenciasDeNotasDeVenta {
  const { auditoria, reloj, unidadDeTrabajo } = dependenciasCompartidas();
  const certificaciones = new CertificacionesDeVentasDrizzle();
  return {
    ...{ auditoria, reloj, unidadDeTrabajo, certificaciones, permisosDeUsuario },
    ...segundaPersona(),
    ...notasGuardadas(),
    certificacionesDelCertificador: certificaciones,
    guardia: guardiaDeFunciones(),
    ahora: () => new Date(),
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    notasSobreLaFactura: new NotasSobreLaFacturaDrizzle(),
    ventas: new RepositorioDeDevolucionesDeVentaDrizzle(),
    porCertificar: new VentaPorCertificarDrizzle(),
    tramites: new TramitesFelDrizzle(),
    emisores: new EmisoresDeFacturasDrizzle(),
    clientes: new ClientesDeFacturasDrizzle(),
    ajustes: new AjustesDeFacturasEnConfiguracion(),
    facturas: new FacturasDeLasNotasEnMediador(),
    libro: new OrdenesDeFacturaEnMediador(),
    ...cartera(),
    conceptos: new ConceptosDeIngresoActivosDrizzle(),
    intereses: dependenciasDeIntereses(),
  };
}

export const confirmacionDeNotasDeVenta = (): ConfirmarNotaDeVenta => new ConfirmarNotaDeVenta(dependencias());

/** Raíz de composición de las notas de débito y rebajas (FEL-C12). */
export function rutasDeNotasDeVentaComponidas(): FastifyPluginAsync {
  const todo = dependencias();
  return rutasDeNotasDeVenta({
    consultar: new ConsultarNotasDeVenta(todo),
    revisar: new RevisarNotaDeVenta(todo),
    pedir: new PedirNotaDeVenta(todo),
    descargar: new DescargarNotaDeVenta(todo),
  });
}
