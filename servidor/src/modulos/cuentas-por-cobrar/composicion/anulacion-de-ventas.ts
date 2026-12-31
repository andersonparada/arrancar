import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { AnulacionDirectaDrizzle } from '../infraestructura/persistencia/anulacion-directa.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeTramites } from '../aplicacion/apoyo/ventas/tramites/dependencias-de-tramites.js';
import { TramitesFelDrizzle } from '../infraestructura/persistencia/tramites-fel.drizzle.js';
import { AnulacionesDelCertificadorEnMediador } from '../infraestructura/anulaciones-del-certificador-en-mediador.js';
import { SolicitudesDeNotasEnMediador } from '../infraestructura/facturas-de-ventas-en-mediador.js';
import { AjustesDeFacturasEnConfiguracion } from '../infraestructura/ajustes-de-facturas-en-configuracion.js';
import { VentasConCertificadorLeidasDrizzle } from '../infraestructura/persistencia/ventas-con-certificador-leidas.drizzle.js';
import { FacturasDeLasNotasEnMediador } from '../infraestructura/facturas-de-las-notas-en-mediador.js';
import { NotasDeVentaDrizzle } from '../infraestructura/persistencia/notas-de-venta.drizzle.js';
import { avisoDeAnulacionDelPasado } from './aviso-de-anulaciones.js';
import { liberadorDelCargo } from './documentos.js';
import type { DependenciasDeVentas } from '../aplicacion/apoyo/ventas/dependencias-de-ventas.js';
import { OrdenesDeFacturaEnMediador } from '../infraestructura/ordenes-de-facturas-en-mediador.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { lectorDeFacturaElectronica } from './factura-electronica.js';
import { OrdenesDeCertificacionEnMediador } from '../infraestructura/ordenes-de-certificacion-en-mediador.js';
import { ModuloDeFacturasEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { CatalogoDeCajaDrizzle } from '../infraestructura/persistencia/catalogo-de-caja.drizzle.js';
import { ConsultasDeTurnosDrizzle } from '../infraestructura/persistencia/consultas-de-turnos.drizzle.js';
import { PartidasDelTurnoDrizzle } from '../infraestructura/persistencia/partidas-del-turno.drizzle.js';
import { RepositorioDeMovimientosDrizzle } from '../infraestructura/persistencia/repositorio-de-movimientos.drizzle.js';
import { RepositorioDeTurnosDrizzle } from '../infraestructura/persistencia/repositorio-de-turnos.drizzle.js';
import { RepositorioDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones-de-venta.drizzle.js';

/** Las notas rechazadas que ya no se repiten cuando se anula la venta. */
const notasQueSeCierran = () => ({
  notasDeDevolucion: new SolicitudesDeNotasEnMediador(),
  notasDeVenta: new NotasDeVentaDrizzle(),
  facturasDeLasNotas: new FacturasDeLasNotasEnMediador(),
});

/** Anular una venta puede sacar dinero del turno de hoy y, con certificador, se pide y se espera a la SAT. */
export const dependenciasDeAnular = (dependencias: DependenciasDeVentas): DependenciasDeTramites => ({
  ...dependencias,
  certificaciones: new CertificacionesDeVentasDrizzle(),
  facturas: new OrdenesDeFacturaEnMediador(),
  moduloDeFacturas: new ModuloDeFacturasEnRegistro(),
  turnos: new RepositorioDeTurnosDrizzle(),
  consultasDeTurnos: new ConsultasDeTurnosDrizzle(),
  anulacionDirecta: new AnulacionDirectaDrizzle(),
  dinero: new DineroGuardadoDrizzle(),
  partidas: new PartidasDelTurnoDrizzle(),
  movimientos: new RepositorioDeMovimientosDrizzle(),
  catalogo: new CatalogoDeCajaDrizzle(),
  devolucionesDeVenta: new RepositorioDeDevolucionesDeVentaDrizzle(),
  solicitudesDeFactura: new OrdenesDeCertificacionEnMediador(),
  facturaElectronica: lectorDeFacturaElectronica(),
  tramites: new TramitesFelDrizzle(),
  avisoDelPasado: avisoDeAnulacionDelPasado(),
  anulaciones: new AnulacionesDelCertificadorEnMediador(),
  ...notasQueSeCierran(),
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  ventasCertificadas: new VentasConCertificadorLeidasDrizzle(),
  plazoDeAnulacion: new AjustesDeFacturasEnConfiguracion(),
  liberador: liberadorDelCargo(dependencias.auditoria),
  documentosDeCartera: new RepositorioDeDocumentosDrizzle(),
});
