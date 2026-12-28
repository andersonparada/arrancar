import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ComprasSinFacturaDelMes } from '../aplicacion/casos-uso/compras/compras-sin-factura-del-mes.js';
import { InicioContableDeGanaderiaEnMediador } from '../infraestructura/inicio-contable-en-mediador.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularBaja } from '../aplicacion/casos-uso/bajas/anular-baja.js';
import { ListarBajas, ObtenerBaja } from '../aplicacion/casos-uso/bajas/consultar-bajas.js';
import type { DependenciasDeBajas } from '../aplicacion/casos-uso/bajas/dependencias-de-bajas.js';
import { RegistrarBaja } from '../aplicacion/casos-uso/bajas/registrar-baja.js';
import { SalidaPedidaDeLote } from '../aplicacion/casos-uso/bajas/salida-pedida-de-lote.js';
import { SalidasDelHato } from '../aplicacion/casos-uso/bajas/salidas-del-hato.js';
import { AnularCompra } from '../aplicacion/casos-uso/compras/anular-compra.js';
import {
  ListarCompras,
  ListarLineasDelLibroParaLigar,
  ObtenerCompra,
} from '../aplicacion/casos-uso/compras/consultar-compras.js';
import type { DependenciasDeCompras } from '../aplicacion/casos-uso/compras/dependencias-de-compras.js';
import { LigarLineasDeCompra, QuitarLineaDeCompra } from '../aplicacion/casos-uso/compras/lineas-de-la-compra.js';
import { RegistrarCompra } from '../aplicacion/casos-uso/compras/registrar-compra.js';
import { DarDeAltaAnimal } from '../aplicacion/casos-uso/animales/dar-de-alta-animal.js';
import {
  AgregarDocumentoDeRespaldo,
  ListarDocumentosDeRespaldo,
  QuitarDocumentoDeRespaldo,
} from '../aplicacion/casos-uso/documentos/documentos-de-respaldo.js';
import {
  AbrirArchivoDeDocumento,
  SubirArchivoDeDocumento,
} from '../aplicacion/casos-uso/documentos/archivo-del-documento.js';
import { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import { ListarVentas, ObtenerVenta } from '../aplicacion/casos-uso/ventas/consultar-ventas.js';
import type { DependenciasDeVentas } from '../aplicacion/casos-uso/ventas/dependencias-de-ventas.js';
import {
  DesligarDocumentoDeVenta,
  LigarDocumentoDeVenta,
} from '../aplicacion/casos-uso/ventas/ligar-documento-de-venta.js';
import { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import { BajasControlador } from '../http/bajas.controlador.js';
import { rutasBajas } from '../http/bajas.rutas.js';
import { ComprasControlador } from '../http/compras.controlador.js';
import { rutasCompras } from '../http/compras.rutas.js';
import { DocumentosDeRespaldoControlador } from '../http/documentos-de-respaldo.controlador.js';
import { VentasControlador } from '../http/ventas.controlador.js';
import { rutasVentas } from '../http/ventas.rutas.js';
import {
  ConfiguracionDeVentasEnConfiguracion,
  DocumentosDeVentaEnMediador,
} from '../infraestructura/documentos-de-venta-en-mediador.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { ConsultasAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-aplicaciones.drizzle.js';
import { ConsultasBajasDrizzle } from '../infraestructura/persistencia/consultas-de-bajas.drizzle.js';
import { ConsultasComprasDrizzle } from '../infraestructura/persistencia/consultas-de-compras.drizzle.js';
import { ConsultasPesajesDrizzle } from '../infraestructura/persistencia/consultas-pesajes.drizzle.js';
import { ConsultasVentasDrizzle } from '../infraestructura/persistencia/consultas-de-ventas.drizzle.js';
import { DocumentosDeRespaldoDrizzle } from '../infraestructura/persistencia/documentos-de-respaldo.drizzle.js';
import { LineasDeComprasDrizzle } from '../infraestructura/persistencia/lineas-de-compras.drizzle.js';
import { LocalidadesVisiblesDrizzle } from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RetirosDeLotesDrizzle } from '../infraestructura/persistencia/lotes-en-retiro.drizzle.js';
import { RepositorioAnimalesDrizzle } from '../infraestructura/persistencia/repositorio-animales.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';
import { RepositorioMovimientosDeLoteDrizzle } from '../infraestructura/persistencia/repositorio-movimientos-de-lote.drizzle.js';
import {
  RepositorioBajasDrizzle,
  RepositorioComprasDrizzle,
  RepositorioVentasDrizzle,
} from '../infraestructura/persistencia/repositorios-de-salidas.drizzle.js';
import { VidaEnElHatoDrizzle } from '../infraestructura/persistencia/vida-en-el-hato.drizzle.js';
import { RegimenDeLaEmpresaEnMediador } from '../infraestructura/referencias-de-leche-en-el-sistema.js';
import { dependenciasDeAnimales } from './animales.js';
import { crearRevisorDelCierre } from './cierre.js';

export const dependenciasDeBajas = (): DependenciasDeBajas => {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    publicadorDeEventos: compartidas.publicadorDeEventos,
    cierre: crearRevisorDelCierre(),
    repositorio: new RepositorioBajasDrizzle(),
    movimientos: new RepositorioMovimientosDeLoteDrizzle(),
    lotes: new RepositorioLotesDrizzle(),
    retiros: new RetirosDeLotesDrizzle(),
    consultas: new ConsultasBajasDrizzle(),
    ventas: new ConsultasVentasDrizzle(),
    animales: new RepositorioAnimalesDrizzle(),
    vida: new VidaEnElHatoDrizzle(),
    aplicaciones: new ConsultasAplicacionesDrizzle(),
    permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
    documentos: new DocumentosDeRespaldoDrizzle(),
    regimen: new RegimenDeLaEmpresaEnMediador(),
  };
};

/** Cómo salen del hato los animales y las cabezas de lotes de una venta. */
const salidasDe = (bajas: DependenciasDeBajas) => ({
  salidas: new SalidasDelHato(bajas),
  cabezas: new SalidaPedidaDeLote(bajas),
  lotes: bajas.lotes,
  movimientos: bajas.movimientos,
});

const dependenciasDeVentas = (): DependenciasDeVentas => {
  const bajas = dependenciasDeBajas();
  const hato = dependenciasDeAnimales();
  return {
    unidadDeTrabajo: bajas.unidadDeTrabajo,
    auditoria: bajas.auditoria,
    reloj: bajas.reloj,
    publicadorDeEventos: bajas.publicadorDeEventos,
    cierre: bajas.cierre,
    repositorio: new RepositorioVentasDrizzle(),
    consultas: bajas.ventas,
    bajas: bajas.consultas,
    repositorioDeBajas: bajas.repositorio,
    ...salidasDe(bajas),
    animales: bajas.animales,
    localidades: new LocalidadesVisiblesDrizzle(),
    terceros: hato.terceros,
    documentos: bajas.documentos,
    documentosDeVenta: new DocumentosDeVentaEnMediador(),
    configuracion: new ConfiguracionDeVentasEnConfiguracion(),
    permisos: bajas.permisos,
    correlativos: dependenciasCompartidas().correlativos,
  };
};

const dependenciasDeCompras = (): DependenciasDeCompras => {
  const hato = dependenciasDeAnimales();
  return {
    unidadDeTrabajo: hato.unidadDeTrabajo,
    repositorio: new RepositorioComprasDrizzle(),
    consultas: new ConsultasComprasDrizzle(),
    lineas: new LineasDeComprasDrizzle(),
    documentos: new DocumentosDeRespaldoDrizzle(),
    inicioContable: new InicioContableDeGanaderiaEnMediador(),
    permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
    correlativos: dependenciasCompartidas().correlativos,
    hato,
    pesajes: new ConsultasPesajesDrizzle(),
    altas: new DarDeAltaAnimal(hato),
    lotes: new RepositorioLotesDrizzle(),
    movimientos: new RepositorioMovimientosDeLoteDrizzle(),
  };
};

/** Controlador de los documentos de respaldo, compartido con los traslados. */
export const controladorDeDocumentos = () => {
  const compartidas = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    documentos: new DocumentosDeRespaldoDrizzle(),
    archivos: compartidas.documentos,
  };
  return new DocumentosDeRespaldoControlador({
    listar: new ListarDocumentosDeRespaldo(dependencias),
    agregar: new AgregarDocumentoDeRespaldo(dependencias),
    quitar: new QuitarDocumentoDeRespaldo(dependencias),
    subirArchivo: new SubirArchivoDeDocumento(dependencias),
    abrirArchivo: new AbrirArchivoDeDocumento(dependencias),
  });
};

/** Raíz de composición de las bajas: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeBajas() {
  const dependencias = dependenciasDeBajas();
  const casos = {
    listar: new ListarBajas(dependencias),
    obtener: new ObtenerBaja(dependencias),
    registrar: new RegistrarBaja(dependencias),
    anular: new AnularBaja(dependencias),
  };
  return rutasBajas(new BajasControlador(casos), controladorDeDocumentos());
}

/** Contabilidad pregunta antes de cerrar un mes (`contabilidad.revisar_cierre`): solo avisa. */
function responderLaRevisionDelMes(compras: ListarCompras): void {
  const aviso = new ComprasSinFacturaDelMes(compras, new ModulosActivosDeLaCuentaEnRegistro());
  mediador.responder('ganaderia', 'contabilidad.revisar_cierre', (datos, operador) => aviso.ejecutar(operador, datos));
}

/** Raíz de composición de las compras de ganado. */
export function rutasDeCompras() {
  const dependencias = dependenciasDeCompras();
  const casos = {
    listar: new ListarCompras(dependencias),
    lineasDelLibro: new ListarLineasDelLibroParaLigar(dependencias),
    obtener: new ObtenerCompra(dependencias),
    registrar: new RegistrarCompra(dependencias),
    ligarLineas: new LigarLineasDeCompra(dependencias),
    quitarLinea: new QuitarLineaDeCompra(dependencias),
    anular: new AnularCompra(dependencias),
  };
  responderLaRevisionDelMes(casos.listar);
  return rutasCompras(new ComprasControlador(casos), controladorDeDocumentos());
}

/** Raíz de composición de las ventas de ganado. */
export function rutasDeVentas() {
  const dependencias = dependenciasDeVentas();
  const casos = {
    listar: new ListarVentas(dependencias),
    obtener: new ObtenerVenta(dependencias),
    registrar: new RegistrarVenta(dependencias),
    ligar: new LigarDocumentoDeVenta(dependencias),
    desligar: new DesligarDocumentoDeVenta(dependencias),
    anular: new AnularVenta(dependencias),
  };
  return rutasVentas(new VentasControlador(casos), controladorDeDocumentos());
}
