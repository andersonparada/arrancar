import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  PedidoDeEmision,
  SolicitudDelDocumento,
} from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type {
  AjustesDeFacturas,
  ClientesDeFacturas,
  EmisoresDeFacturas,
  VentasPorCertificar,
} from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type { VentasConCertificadorLeidas } from '../../../puertos/puertos-de-factura-electronica.js';
import type { AnulacionesDelCertificador, TramitesFel } from '../../../puertos/puertos-de-tramites-fel.js';
import type { CertificacionesDelCertificador } from '../../../puertos/puertos-de-venta-certificada.js';
import type { DependenciasDeDevolverVenta } from '../dependencias.js';
import type { NotasRechazadas } from '../../../puertos/puertos-de-notas-rechazadas.js';

/** El recurso de la solicitud de una nota: su documento es el trámite que la pidió. */
export const RECURSO_DE_LA_NOTA = 'cuentas-por-cobrar.devoluciones-de-venta';

export const PERMISO_DE_DINERO_FUERA_DE_PLAZO = 'cuentas-por-cobrar.ventas.devolver-dinero-fuera-de-plazo';

export interface AjustesDeLaDevolucion extends Pick<AjustesDeFacturas, 'topeDeConsumidorFinalCentavos'> {
  diasParaConsumidorFinal(operador: Operador): Promise<number>;
  notasAConsumidorFinal(operador: Operador): Promise<boolean>;
  identificacionDelSaldo(operador: Operador): Promise<'avisar' | 'exigir'>;
}

/** Las notas en Factura electrónica; corren en la transacción de la devolución. */
export interface SolicitudesDeNotas {
  pedir(operador: Operador, pedido: PedidoDeEmision): Promise<{ solicitudId: string }>;
  /** La solicitud de la factura de una venta: la nota sale por su misma conexión. */
  deLaVenta(operador: Operador, ventaId: string): Promise<SolicitudDelDocumento | null>;
  /** La nota de un trámite rechazado deja de pedir atención. */
  cerrar(operador: Operador, tramiteId: string): Promise<void>;
}

export interface DependenciasDeDevolverConCertificador extends DependenciasDeDevolverVenta {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>;
  ahora: () => Date;
  tramites: TramitesFel;
  modulosDeCertificacion: { estanActivos(operador: Operador): Promise<boolean> };
  ventasCertificadas: VentasConCertificadorLeidas;
  porCertificar: VentasPorCertificar;
  emisores: EmisoresDeFacturas;
  clientes: ClientesDeFacturas;
  ajustes: AjustesDeLaDevolucion;
  anulaciones: Pick<AnulacionesDelCertificador, 'revisarEnElLibro' | 'avisosDeLaNota'>;
  solicitudes: SolicitudesDeNotas;
  /** Las notas que la SAT rechazó: con una pedida de nuevo no se devuelve. */
  rechazadasPorLaSat: Pick<NotasRechazadas, 'deLaVenta'>;
  certificacionesDelCertificador: CertificacionesDelCertificador;
}
