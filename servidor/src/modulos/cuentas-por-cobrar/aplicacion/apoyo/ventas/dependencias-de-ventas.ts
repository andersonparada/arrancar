import type { OrdenesDeProduccion } from '../../puertos/puertos-de-produccion.js';
import type { PiezasDeAnulacionDeFactura } from './con-factura/anulacion-de-la-factura.js';
import type { AjustesVigentes } from '../../puertos/puertos-de-conteos.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import type { AnulacionDirectaDeVenta } from '../../puertos/puertos-de-anulacion-directa.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos, PoliticaDeReinicioAnual } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { AutorizacionesDeCaja, ConsultasDeAutorizantes } from '../../puertos/puertos-de-autorizaciones.js';
import type { ConsultasDeAccesosACajas, RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { LecturasDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { RepositorioFormas } from '../../puertos/puertos-de-formas.js';
import type {
  AvisosDeVenta,
  ConsultasDeVentas,
  ConsultasParaVender,
  NumeracionesParaVender,
  RepositorioDeVentas,
} from '../../puertos/puertos-de-ventas.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type {
  LecturasDeInventarios,
  ModulosDeLaVenta,
  OrdenesDeInventarios,
} from '../../puertos/puertos-de-descarga.js';
import type { OrdenesDeReclasificacion } from '../../puertos/puertos-de-reclasificacion.js';
import type { DependenciasDeCarteraDeVenta } from './dependencias-de-cartera-de-venta.js';
import type { SolicitudesDeLaVenta } from '../../puertos/puertos-de-certificacion-de-venta.js';
import type { ConsultasDeTurnos } from '../../puertos/puertos-de-turnos.js';
import type { DependenciasDeDevolucionDeCaja } from '../devoluciones-de-caja/salida-por-devolucion.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { FacturaElectronicaDeVentas } from '../../puertos/puertos-de-factura-electronica.js';

/** El recurso con que se auditan y se publican las ventas. */
export const RECURSO_DE_VENTAS = 'cuentas-por-cobrar.ventas';

/** Anular una venta además puede devolver dinero desde el turno de hoy. */
export type DependenciasDeAnularVenta = DependenciasDeVentas &
  DependenciasDeDevolucionDeCaja &
  PiezasDeAnulacionDeFactura & {
    consultasDeTurnos: ConsultasDeTurnos;
    anulacionDirecta: AnulacionDirectaDeVenta;
    dinero: Pick<DineroGuardado, 'saldosAl'>;
    devolucionesDeVenta: LecturasDeDevolucionesDeVenta;
    /** La solicitud de factura de una venta sin certificar, que se cancela al anularla. */
    solicitudesDeFactura: SolicitudesDeLaVenta;
    /** La ficha reemplaza su venta por la que responde la anulación: debe traer en qué quedó la factura. */
    facturaElectronica: FacturaElectronicaDeVentas;
  };

/** Lo que usan los casos de uso de las ventas. */
export interface DependenciasDeVentas {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  publicadorDeEventos: PublicadorEventos;
  reloj: Reloj;
  /** Nada se vende ni se entrega antes de la fecha de inicio. */
  cargaInicial: CargaInicial;
  /** La hora exacta de la venta: la pone el servidor (S-24). */
  ahora: () => Date;
  correlativos: Correlativos;
  reinicioAnual: PoliticaDeReinicioAnual;
  permisosDeUsuario: PermisosDeUsuario;
  controles: ConfiguracionDeControles;
  cajas: RepositorioDeCajas;
  formas: RepositorioFormas;
  ventas: RepositorioDeVentas;
  consultas: ConsultasDeVentas;
  paraVender: ConsultasParaVender;
  numeraciones: NumeracionesParaVender;
  autorizaciones: AutorizacionesDeCaja;
  /** Para volver a comprobar, al anular, que quien se autoaprobó de verdad era la única persona que podía autorizar. */
  autorizantes: ConsultasDeAutorizantes;
  accesos: ConsultasDeAccesosACajas;
  /** Antes de anular una venta, avisa a los módulos que la ligan. */
  avisos: AvisosDeVenta;
  /** Las órdenes a Inventarios y lo que se lee de él. */
  ordenes: OrdenesDeInventarios;
  inventarios: LecturasDeInventarios;
  /** Que no se desactive un módulo mientras entra una venta con mercadería. */
  modulos: ModulosDeLaVenta;
  /** Lo que se hace al momento de venderlo. */
  produccion: OrdenesDeProduccion;
  /** La orden que reemplaza la salida de una venta anulada cuya mercadería no volvió (VCJ-4j). */
  reclasificacion: OrdenesDeReclasificacion;
  /** La cartera de clientes: crédito, mixto y anticipos de pedidos. */
  cartera: DependenciasDeCarteraDeVenta;
  /** Para no anotar dos veces el efectivo que ya quedó como sobrante de un conteo. */
  ajustesDeConteo: AjustesVigentes;
}
