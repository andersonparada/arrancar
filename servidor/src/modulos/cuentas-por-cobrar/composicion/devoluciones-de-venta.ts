import type { FastifyPluginAsync } from 'fastify';
import { ProduccionEnMediador } from '../infraestructura/produccion-en-mediador.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AplicarAbonoRecibido } from '../aplicacion/apoyo/aplicaciones/aplicar-abono-recibido.js';
import type { DependenciasDeDevolverVenta } from '../aplicacion/apoyo/devoluciones-de-venta/dependencias.js';
import {
  ListarDevolucionesDeVenta,
  ObtenerDevolucionDeVenta,
} from '../aplicacion/casos-uso/devoluciones-de-venta/leer-devoluciones-de-venta.js';
import { AnularDevolucionDeVenta } from '../aplicacion/casos-uso/devoluciones-de-venta/anular-devolucion-de-venta.js';
import { DevolverConCertificador } from '../aplicacion/casos-uso/devoluciones-de-venta/devolver-con-certificador.js';
import { ConfirmarNotaDeDevolucion } from '../aplicacion/casos-uso/devoluciones-de-venta/confirmar-nota-de-devolucion.js';
import { dependenciasDeDevolverConCertificador } from './devoluciones-certificadas.js';
import { ObtenerDatosParaDevolver } from '../aplicacion/casos-uso/devoluciones-de-venta/obtener-datos-para-devolver.js';
import { RegistrarDevolucionDeVenta } from '../aplicacion/casos-uso/devoluciones-de-venta/registrar-devolucion-de-venta.js';
import { DevolucionesDeVentaControlador } from '../http/devoluciones-de-venta.controlador.js';
import { rutasDeDevolucionesDeVenta } from '../http/devoluciones-de-venta.rutas.js';
import { ConsultasDeTurnosDrizzle } from '../infraestructura/persistencia/consultas-de-turnos.drizzle.js';
import { ConsultasMediosDePagoDrizzle } from '../infraestructura/persistencia/consultas-medios-de-pago.drizzle.js';
import { ControlesEnConfiguracion } from '../infraestructura/controles-en-configuracion.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { BancosActivoEnRegistro } from '../infraestructura/bancos-activo-en-registro.js';
import { OrdenesDeDevolucionAlBancoEnMediador } from '../infraestructura/ordenes-de-devoluciones-en-mediador.js';
import { OrdenesDeFacturaEnMediador } from '../infraestructura/ordenes-de-facturas-en-mediador.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import { ModuloDeFacturasEnRegistro, ModulosDeLaVentaEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { OrdenesDeVentaEnMediador } from '../infraestructura/ordenes-de-venta-en-mediador.js';
import { OrdenesDePerdidasEnMediador } from '../infraestructura/perdidas-en-mediador.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { CabidaDeMovimientosDrizzle } from '../infraestructura/persistencia/cabida-de-movimientos.drizzle.js';
import { CatalogoDeCajaDrizzle } from '../infraestructura/persistencia/catalogo-de-caja.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { ConsultasParaVenderDrizzle } from '../infraestructura/persistencia/consultas-para-vender.drizzle.js';
import { NumeradorDeDevolucionesDrizzle } from '../infraestructura/persistencia/numerador-de-devoluciones.drizzle.js';
import { PartidasDelTurnoDrizzle } from '../infraestructura/persistencia/partidas-del-turno.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { RepositorioDeAnulacionDeDevolucionDrizzle } from '../infraestructura/persistencia/repositorio-de-anulacion-de-devolucion.drizzle.js';
import { RepositorioDeAplicacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-aplicaciones.drizzle.js';
import { SaldosDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/saldos-de-devoluciones-de-venta.drizzle.js';
import { RepositorioDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones-de-venta.drizzle.js';
import { RepositorioDeDevolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { RepositorioDeMovimientosDrizzle } from '../infraestructura/persistencia/repositorio-de-movimientos.drizzle.js';
import { RepositorioDeTurnosDrizzle } from '../infraestructura/persistencia/repositorio-de-turnos.drizzle.js';
import { RepositorioDeVentasDrizzle } from '../infraestructura/persistencia/repositorio-de-ventas.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** El abono de la rebaja se aplica solo, como cualquier nota recibida. */
function cartera() {
  const { reloj } = dependenciasCompartidas();
  const documentos = new RepositorioDeDocumentosDrizzle();
  const consultasDeDocumentos = new ConsultasDeDocumentosDrizzle();
  const aplicador = new AplicarAbonoRecibido({
    ...{ documentos, consultas: consultasDeDocumentos, reloj },
    aplicaciones: new RepositorioDeAplicacionesDrizzle(),
    libro: new LibroDeVentasEnMediador(),
    cabida: new CabidaDeMovimientosDrizzle(),
  });
  return { documentos, consultasDeDocumentos, aplicador };
}

const facturas = () => ({
  certificaciones: new CertificacionesDeVentasDrizzle(),
  notas: new OrdenesDeFacturaEnMediador(),
  moduloDeFacturas: new ModuloDeFacturasEnRegistro(),
});

const caja = () => ({
  turnos: new RepositorioDeTurnosDrizzle(),
  partidas: new PartidasDelTurnoDrizzle(),
  movimientos: new RepositorioDeMovimientosDrizzle(),
  catalogo: new CatalogoDeCajaDrizzle(),
  autorizaciones: new AutorizacionesDeCajaDrizzle(),
  accesos: new ConsultasDeAccesosACajasDrizzle(),
  autorizantes: new ConsultasDeAutorizantesDrizzle(),
});

export function dependenciasDeDevolverVenta(): DependenciasDeDevolverVenta {
  const { auditoria, publicadorDeEventos, reloj, correlativos, unidadDeTrabajo } = dependenciasCompartidas();
  return {
    ...{ auditoria, publicadorDeEventos, reloj, correlativos, permisosDeUsuario },
    guardia: guardiaDeFunciones(),
    controles: new ControlesEnConfiguracion(),
    devolucionesDeVenta: new RepositorioDeDevolucionesDeVentaDrizzle(),
    saldoMarcado: new SaldosDeDevolucionesDeVentaDrizzle(),
    ventas: new RepositorioDeVentasDrizzle(),
    paraVender: new ConsultasParaVenderDrizzle(),
    ordenes: new OrdenesDeVentaEnMediador(unidadDeTrabajo),
    modulos: new ModulosDeLaVentaEnRegistro(),
    perdidas: new OrdenesDePerdidasEnMediador(),
    devoluciones: new RepositorioDeDevolucionesDrizzle(),
    numeradorDeDevoluciones: new NumeradorDeDevolucionesDrizzle(correlativos),
    ...facturas(),
    bancos: new BancosActivoEnRegistro(),
    banco: new OrdenesDeDevolucionAlBancoEnMediador(),
    ...cartera(),
    ...caja(),
  };
}

/** La respuesta del certificador a la nota de una devolución. */
export const confirmacionDeNotas = (): ConfirmarNotaDeDevolucion =>
  new ConfirmarNotaDeDevolucion(dependenciasDeDevolverConCertificador(dependenciasDeDevolverVenta()));

/** Raíz de composición de las devoluciones de ventas. */
export function rutasDeDevolucionesDeVentaComponidas(): FastifyPluginAsync {
  const dependencias = dependenciasDeDevolverVenta();
  return rutasDeDevolucionesDeVenta(
    new DevolucionesDeVentaControlador({
      datos: new ObtenerDatosParaDevolver({
        ...dependenciasDeDevolverConCertificador(dependencias),
        produccion: new ProduccionEnMediador(),
        consultasDeTurnos: new ConsultasDeTurnosDrizzle(),
        consultasDeMedios: new ConsultasMediosDePagoDrizzle(),
      }),
      registrar: new RegistrarDevolucionDeVenta(dependencias),
      conCertificador: new DevolverConCertificador(dependenciasDeDevolverConCertificador(dependencias)),
      listar: new ListarDevolucionesDeVenta(dependencias),
      obtener: new ObtenerDevolucionDeVenta(dependencias),
      anular: new AnularDevolucionDeVenta({
        ...dependencias,
        anulaciones: new RepositorioDeAnulacionDeDevolucionDrizzle(),
        facturas: new OrdenesDeFacturaEnMediador(),
        devoluciones: new RepositorioDeDevolucionesDrizzle(),
        documentos: new RepositorioDeDocumentosDrizzle(),
        movimientosDeDocumentos: new MovimientosDeDocumentosDrizzle(),
      }),
    }),
  );
}
