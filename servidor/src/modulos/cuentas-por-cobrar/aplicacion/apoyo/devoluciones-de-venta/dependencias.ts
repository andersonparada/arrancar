import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ConsultasDeAutorizantes } from '../../puertos/puertos-de-autorizaciones.js';
import type { OrdenesDeDevolucionAlBanco } from '../../puertos/puertos-de-devoluciones.js';
import type { BancosDeLaCuenta } from '../../puertos/puertos-de-salidas.js';
import type { CertificacionesDeVentas } from '../../puertos/puertos-de-certificaciones.js';
import type { ModuloDeFacturas, OrdenesDeNotas } from '../../puertos/puertos-de-facturas.js';
import type { ConsultasDeAccesosACajas } from '../../puertos/puertos-de-cajas.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { ModulosDeLaVenta, OrdenesDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { OrdenesDePerdidas } from '../../puertos/puertos-de-perdidas.js';
import type {
  NumeradorDeDevoluciones,
  RepositorioDeDevoluciones,
  SaldosDeDevolucionesDeVenta,
} from '../../puertos/puertos-de-devoluciones.js';
import type { RepositorioDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { ConsultasParaVender, RepositorioDeVentas } from '../../puertos/puertos-de-ventas.js';
import type { AplicadorDeAbonoRecibido } from '../aplicaciones/aplicar-abono-recibido.js';
import type { DependenciasDeDevolucionDeCaja } from '../devoluciones-de-caja/salida-por-devolucion.js';

/** El recurso con que se auditan las devoluciones de ventas; su rastro es permanente. */
export const RECURSO_DE_DEVOLUCIONES_DE_VENTA = 'cuentas-por-cobrar.devoluciones-de-venta';

/** El correlativo de las devoluciones de ventas, por empresa y año. */
export const CORRELATIVO_DE_DEVOLUCIONES_DE_VENTA = 'cuentas-por-cobrar.devoluciones-de-venta';

/** Lo que usa devolver parte de una venta: además del turno, la cartera, el kardex y la segunda persona. */
export interface DependenciasDeDevolverVenta extends DependenciasDeDevolucionDeCaja {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  publicadorDeEventos: PublicadorEventos;
  reloj: Reloj;
  permisosDeUsuario: PermisosDeUsuario;
  accesos: ConsultasDeAccesosACajas;
  autorizantes: ConsultasDeAutorizantes;
  controles: ConfiguracionDeControles;
  devolucionesDeVenta: RepositorioDeDevolucionesDeVenta;
  saldoMarcado: Pick<SaldosDeDevolucionesDeVenta, 'marcadoDeLaVenta'>;
  ventas: Pick<
    RepositorioDeVentas,
    'pagosPorAnular' | 'estaRegularizada' | 'estaEnUnaFacturaDelDia' | 'facturaQueLaCubre'
  >;
  paraVender: Pick<ConsultasParaVender, 'funciones'>;
  documentos: Pick<RepositorioDeDocumentos, 'agregar' | 'buscarPorId' | 'buscarPorDocumentoDeLibro'>;
  consultasDeDocumentos: Pick<ConsultasDeDocumentos, 'buscar'>;
  aplicador: AplicadorDeAbonoRecibido;
  ordenes: Pick<OrdenesDeInventarios, 'devolverSalida' | 'anularDevolucion'>;
  modulos: ModulosDeLaVenta;
  /** Lo devuelto de algo hecho al momento que se perdió. */
  perdidas: OrdenesDePerdidas;
  devoluciones: Pick<RepositorioDeDevoluciones, 'agregar'>;
  certificaciones: CertificacionesDeVentas;
  notas: OrdenesDeNotas;
  moduloDeFacturas: ModuloDeFacturas;
  bancos: BancosDeLaCuenta;
  banco: OrdenesDeDevolucionAlBanco;
  numeradorDeDevoluciones: NumeradorDeDevoluciones;
}
