import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  ArchivoDeFactura,
  SolicitudDelDocumento,
} from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { FacturaElectronicaDto, VentaConCertificadorLeida } from '../../dominio/factura-electronica.js';

export interface VentasConCertificadorLeidas {
  /** `null` si no existe, no se ve o no se vendió con certificador. */
  leer(ventaId: string): Promise<VentaConCertificadorLeida | null>;
}

/** Lo que Factura electrónica sabe de la factura de una venta. */
export interface FacturasDeVentas {
  solicitud(operador: Operador, ventaId: string): Promise<SolicitudDelDocumento | null>;
  /** La última anulación pedida de su factura. */
  solicitudDeAnulacion(operador: Operador, ventaId: string): Promise<SolicitudDelDocumento | null>;
  archivo(operador: Operador, ventaId: string, tipo: 'pdf' | 'xml'): Promise<ArchivoDeFactura | null>;
  /** El XML guardado, también con Factura electrónica apagada. */
  xmlGuardado(operador: Operador, ventaId: string): Promise<ArchivoDeFactura | null>;
}

/** Las notas que se pidieron por devoluciones; cada una cuelga de su trámite. */
export interface NotasDeDevoluciones {
  deLaNota(operador: Operador, tramiteId: string): Promise<SolicitudDelDocumento | null>;
  archivoDeLaNota(operador: Operador, tramiteId: string, tipo: 'pdf' | 'xml'): Promise<ArchivoDeFactura | null>;
}

export interface FacturaElectronicaDeVentas {
  /** `null` si la venta no lleva certificador o la cuenta ya no lo usa. */
  de(operador: Operador, ventaId: string): Promise<FacturaElectronicaDto | null>;
  /** La certificó el certificador y hoy la cuenta no lo usa: solo queda bajar su XML. */
  soloQuedaElXml(operador: Operador, ventaId: string): Promise<boolean>;
}

export interface EscenariosDeExencion {
  listar(operador: Operador): Promise<{ numero: number; texto: string }[]>;
}
