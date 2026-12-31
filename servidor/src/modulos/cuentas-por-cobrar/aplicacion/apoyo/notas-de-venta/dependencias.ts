import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { SaldosDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PedidoDeEmision } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type {
  ArchivoDeFactura,
  SolicitudDelDocumento,
} from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { InteresSobreLoExento } from '../../../dominio/nota-de-venta.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type {
  AjustesDeFacturas,
  ClientesDeFacturas,
  EmisoresDeFacturas,
  VentasPorCertificar,
} from '../../puertos/puertos-de-certificacion-de-venta.js';
import type { CertificacionesDeVentas } from '../../puertos/puertos-de-certificaciones.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { RepositorioDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { OrdenesDeNotas } from '../../puertos/puertos-de-facturas.js';
import type {
  ConceptosDeIngresoActivos,
  NotasDeVenta,
  NotasSobreLaFactura,
} from '../../puertos/puertos-de-notas-de-venta.js';
import type { NotasRechazadas } from '../../puertos/puertos-de-notas-rechazadas.js';
import type { TramitesFel } from '../../puertos/puertos-de-tramites-fel.js';
import type { CertificacionesDelCertificador } from '../../puertos/puertos-de-venta-certificada.js';
import type { DependenciasDeAutorizarAnulacion } from '../autorizaciones/autorizar-anulacion.js';
import type { DependenciasDeIntereses } from '../intereses/dependencias-de-intereses.js';

/** El recurso de la solicitud de una nota: su documento es la fila de `notas_de_venta`. */
export const RECURSO_DE_NOTAS_DE_VENTA = 'cuentas-por-cobrar.notas-de-venta';

/** Factura electrónica vista desde las notas; corre en la transacción de quien la pide. */
export interface FacturasDeLasNotas {
  pedir(operador: Operador, pedido: PedidoDeEmision): Promise<{ solicitudId: string }>;
  /** La de la factura de la venta: la nota sale por su misma conexión. */
  deLaVenta(operador: Operador, ventaId: string): Promise<SolicitudDelDocumento | null>;
  deLaNota(operador: Operador, notaId: string): Promise<SolicitudDelDocumento | null>;
  archivo(operador: Operador, notaId: string, tipo: 'pdf' | 'xml'): Promise<ArchivoDeFactura | null>;
  /** Saca de lo pendiente de atender la solicitud rechazada de una nota anterior. */
  cerrar(operador: Operador, notaId: string): Promise<void>;
}

export interface DependenciasDeNotasDeVenta extends DependenciasDeAutorizarAnulacion {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>;
  reloj: { hoy(operador: Operador): Promise<string> };
  ahora: () => Date;
  modulos: { estanActivos(operador: Operador): Promise<boolean> };
  notas: NotasDeVenta;
  notasSobreLaFactura: NotasSobreLaFactura;
  /** Las que la SAT rechazó después de certificadas. */
  rechazadasPorLaSat: Pick<NotasRechazadas, 'deLaVenta'>;
  ventas: Pick<RepositorioDeDevolucionesDeVenta, 'leerVenta' | 'bloquearVenta'>;
  porCertificar: VentasPorCertificar;
  certificaciones: CertificacionesDeVentas;
  certificacionesDelCertificador: CertificacionesDelCertificador;
  tramites: Pick<TramitesFel, 'vivoDeLaVenta'>;
  emisores: EmisoresDeFacturas;
  clientes: ClientesDeFacturas;
  ajustes: Pick<AjustesDeFacturas, 'topeDeConsumidorFinalCentavos'> & {
    notasAConsumidorFinal(operador: Operador): Promise<boolean>;
    identificacionDelSaldo(operador: Operador): Promise<'avisar' | 'exigir'>;
    interesSobreLoExento(operador: Operador): Promise<InteresSobreLoExento>;
    montoDeRebajaSinAutorizacionCentavos(operador: Operador): Promise<number>;
  };
  consultasDeDocumentos: Pick<ConsultasDeDocumentos, 'buscar'>;
  saldoMarcado: Pick<SaldosDeDevolucionesDeVenta, 'marcadoDeLaVenta'>;
  facturas: FacturasDeLasNotas;
  libro: Pick<OrdenesDeNotas, 'registrarNota'>;
  documentos: Pick<RepositorioDeDocumentos, 'buscarPorDocumentoDeLibro'>;
  conceptos: ConceptosDeIngresoActivos;
  intereses: DependenciasDeIntereses;
}
