import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  CargoPorBancarizar,
  EvaluacionDeBancarizacion,
} from '../../../core/contratos/libro-de-compras.contratos.js';
import type { Comprobante } from '../../dominio/comprobantes.js';
import type { SeguimientoDelDocumento } from '../../dominio/documento-anulado.js';

/** Un documento del libro que llega a la bandeja; `documentoAfectadoId` ya es el comprobante de la factura. */
export interface DocumentoRecibido {
  documentoDeCompraId: string;
  proveedorId: string;
  fecha: string;
  montoCentavos: number;
  montoRetenidoCentavos: number;
  esNotaDeCredito: boolean;
  documentoAfectadoId: string | null;
  conActivoFijo: boolean;
}

/** Un vale de gasto: se crea ya dentro del fondo (asignado por quien lo registra). */
export interface ValeDeGastoNuevo {
  fondoId: string;
  fecha: string;
  montoCentavos: number;
  descripcion: string;
  pagadoA: string;
  conceptoDeGastoId: string;
  motivoSinDocumento: string;
  motivoSobreElTope: string | null;
  numero: number;
  anioDeNumero: number;
  asignadoPor: string;
  /** El vale provisional que se liquida con este gasto. */
  valeProvisionalId?: string | null;
}

/** Lo que se escribe al pasar un documento de la bandeja a un fondo. */
export interface AsignacionDeComprobante {
  fondoId: string;
  fecha: string;
  motivoSobreElTope: string | null;
  motivoConRetencion: string | null;
  sinBancarizar: boolean;
  asignadoPor: string;
  /** El vale provisional que se liquida con este documento. */
  valeProvisionalId?: string | null;
}

export interface AnulacionDelComprobante {
  anuladoPor: string;
  motivo: string;
  fechaDeAnulacion: string;
}

/** Las tablas tienen seguridad por empresa y por alcance del fondo (RLS); la bandeja la ve quien tiene el permiso. */
export interface RepositorioDeComprobantes {
  agregarDocumento(nuevo: DocumentoRecibido): Promise<string>;
  agregarVale(nuevo: ValeDeGastoNuevo): Promise<string>;
  buscar(id: string): Promise<Comprobante | null>;
  /** Igual que `buscar`, y deja la fila bloqueada para este caso de uso. */
  bloquear(id: string): Promise<Comprobante | null>;
  /** El comprobante de un documento del libro, esté donde esté. */
  buscarDelDocumento(documentoDeCompraId: string): Promise<Comprobante | null>;
  asignar(id: string, asignacion: AsignacionDeComprobante): Promise<void>;
  /** Limpia fondo, asignación, motivos y marcas, y devuelve la fecha a la de emisión. */
  devolverALaBandeja(id: string, fechaDeEmision: string): Promise<void>;
  anular(id: string, anulacion: AnulacionDelComprobante): Promise<void>;
  /** Deja el comprobante vigente pero «documento anulado, por resolver» (la FEL la anuló su emisor). */
  marcarDocumentoAnulado(id: string, motivo: string): Promise<void>;
  /** Escribe en qué va el documento anulado: por resolver, en disputa o resuelto con su salida. */
  guardarSeguimiento(id: string, seguimiento: SeguimientoDelDocumento): Promise<void>;
  /** Apunta el comprobante a otro documento del libro (el que reemplaza a la factura anulada). */
  ponerDocumento(id: string, documentoDeCompraId: string): Promise<void>;
  /** Borra el comprobante (solo cuando el libro elimina su documento). */
  eliminar(id: string): Promise<void>;
  /** Cuántas notas de crédito vigentes tiene la factura dentro de un fondo (las de la bandeja no la atan). */
  contarNotasVigentes(facturaId: string): Promise<number>;
  /** Si el comprobante estuvo en una reposición ya anulada: esa línea de historial lo ata al fondo y a la fila. */
  tuvoReposicionAnulada(id: string): Promise<boolean>;
}

export interface FiltroDeBandeja {
  proveedorId?: string;
  desde?: string;
  hasta?: string;
  conRetencion?: boolean;
}

export type EstadoDeLosComprobantes = 'pendiente' | 'repuesto' | 'anulado' | 'todos';

export interface FiltroDeComprobantes {
  fondoId: string;
  estado: EstadoDeLosComprobantes;
}

export interface ConsultasDeComprobantes {
  /** Los documentos vigentes sin fondo, del más viejo al más nuevo. */
  bandeja(filtro: FiltroDeBandeja): Promise<Comprobante[]>;
  delFondo(filtro: FiltroDeComprobantes): Promise<Comprobante[]>;
}

/** Las variables de configuración que usan los comprobantes. */
export interface ConfiguracionDeComprobantes {
  topePorOmisionCentavos(operador: Operador): Promise<number>;
  valesDeGasto(operador: Operador): Promise<{ permitidos: boolean; topeCentavos: number }>;
}

/** Lee de Libro de compras que el concepto de gasto exista y esté activo. */
export interface ConceptosDeGasto {
  estaActivo(conceptoId: string): Promise<boolean>;
}

/** La bancarización de un pago en efectivo la evalúa el libro (orden `libro-de-compras.evaluar_bancarizacion`). */
export interface BancarizacionDelLibro {
  evaluar(operador: Operador, pedido: PedidoDeEvaluacion): Promise<EvaluacionDeBancarizacion>;
}

export interface PedidoDeEvaluacion {
  proveedorId: string;
  proveedorNombre: string;
  fecha: string;
  montoEnEfectivoCentavos: number;
  cargos: CargoPorBancarizar[];
}

/** Lo pagado en efectivo al proveedor por todos los fondos de la empresa (aunque el usuario no los vea). */
export interface PagosDeCajaChica {
  /** Suma de `monto + monto_retenido` de los comprobantes asignados del proveedor en el mes (§5.4 h). */
  delProveedorEnElMes(proveedorId: string, mes: string): Promise<{ totalCentavos: number; cantidad: number }>;
}

/**
 * La disputa de la anulación vive en el Libro de compras (CC-12): Caja chica la abre, la retira o la cierra por orden, en
 * su misma transacción, y la lee al mostrar el comprobante. El permiso lo exigió la ruta de Caja chica.
 */
export interface DisputasEnElLibro {
  abrir(operador: Operador, disputa: { documentoId: string; motivo: string; pruebaDePago: string }): Promise<void>;
  retirar(operador: Operador, retiro: { documentoId: string; motivo: string }): Promise<void>;
  /** Cierra la disputa a favor con la FEL nueva (reemplazo). */
  aclarar(
    operador: Operador,
    aclaracion: { documentoId: string; motivo: string; documentoNuevoId: string },
  ): Promise<void>;
}
