import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { DependenciasDeBajas } from '../aplicacion/casos-uso/bajas/dependencias-de-bajas.js';
import { SalidaPedidaDeLote } from '../aplicacion/casos-uso/bajas/salida-pedida-de-lote.js';
import { SalidasDelHato } from '../aplicacion/casos-uso/bajas/salidas-del-hato.js';
import { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import { ListarVentas, ObtenerVenta } from '../aplicacion/casos-uso/ventas/consultar-ventas.js';
import type { DependenciasDeVentas } from '../aplicacion/casos-uso/ventas/dependencias-de-ventas.js';
import {
  DesligarDocumentoDeVenta,
  LigarDocumentoDeVenta,
} from '../aplicacion/casos-uso/ventas/ligar-documento-de-venta.js';
import { ListarDocumentosParaLigar } from '../aplicacion/casos-uso/ventas/listar-documentos-para-ligar.js';
import { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import { VentasControlador } from '../http/ventas.controlador.js';
import { rutasVentas } from '../http/ventas.rutas.js';
import {
  ConfiguracionDeVentasEnConfiguracion,
  DocumentosDeVentaEnMediador,
} from '../infraestructura/documentos-de-venta-en-mediador.js';
import { CandadoDeRespaldosDrizzle } from '../infraestructura/persistencia/candado-de-respaldos.drizzle.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { LocalidadesVisiblesDrizzle } from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RepositorioVentasDrizzle } from '../infraestructura/persistencia/repositorios-de-salidas.drizzle.js';
import { dependenciasDeAnimales } from './animales.js';
import { controladorDeDocumentos, dependenciasDeBajas } from './salidas.js';

/** Cómo salen del hato los animales y las cabezas de lotes de una venta. */
const salidasDe = (bajas: DependenciasDeBajas) => ({
  salidas: new SalidasDelHato(bajas),
  cabezas: new SalidaPedidaDeLote(bajas),
  lotes: bajas.lotes,
  movimientos: bajas.movimientos,
});

/** Lo propio de ligar: el candado de los respaldos y qué módulos tiene la cuenta, para el mensaje de rechazo. */
const paraLigarDocumentos = () => ({
  candado: new CandadoDeRespaldosDrizzle(),
  modulos: new ModulosActivosDeLaCuentaEnRegistro(),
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
    ...paraLigarDocumentos(),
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
    permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
    correlativos: dependenciasCompartidas().correlativos,
  };
};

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
    paraLigar: new ListarDocumentosParaLigar(dependencias),
  };
  return rutasVentas(new VentasControlador(casos), controladorDeDocumentos());
}
