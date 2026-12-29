import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ClaseDeTramite, EstadoDeTramite } from '../../dominio/tramite-fel.js';
import type { SolicitudDeAnulacion } from '../dto/venta.dto.js';

/** Lo que se autorizó: al confirmarse se ejecuta exactamente esto (§8.4-3). */
export interface DatosDelTramite {
  solicitud: SolicitudDeAnulacion;
  autorizadorId: string;
  /** La aceptación de quien responde por el turno de donde sale la devolución; ya se gastó al pedir. */
  aceptacionId: string | null;
  /** El turno, las salidas y los pagos que había al autorizar. */
  huellaDelDinero: string;
}

export interface TramiteFel {
  id: string;
  ventaId: string;
  estado: EstadoDeTramite;
  solicitudId: string;
  motivo: string;
  datos: DatosDelTramite;
  porQueFalta: string | null;
}

export interface TramiteNuevo {
  ventaId: string;
  cajaId: string;
  claseDeCaja: string;
  clase: ClaseDeTramite;
  motivo: string;
  datos: DatosDelTramite;
  autorizacionId: string;
  solicitudId: string;
}

export interface CambiosDelTramite {
  estado?: EstadoDeTramite;
  porQueFalta?: string | null;
  fiscalHechoEn?: Date;
  dineroHechoEn?: Date;
  mercaderiaHechaEn?: Date;
}

export interface TramitesFel {
  /** El que está en curso, bloqueado; `null` si la venta no tiene. */
  vivoDeLaVenta(ventaId: string): Promise<TramiteFel | null>;
  /** El más nuevo, en el estado que esté. */
  ultimoDeLaVenta(ventaId: string): Promise<TramiteFel | null>;
  crear(nuevo: TramiteNuevo): Promise<string>;
  anotar(tramiteId: string, cambios: CambiosDelTramite): Promise<void>;
}

/** Lo que se le pide a Factura electrónica y al Libro para anular de verdad la factura de una venta. */
export interface AnulacionesDelCertificador {
  /**
   * Antes de pedirla: que el libro la deje anular. @returns hasta cuándo y lo que hay que avisar.
   * @throws DocumentoConNotasVigentes o PeriodoDeclarado
   */
  revisarEnElLibro(operador: Operador, documentoDeLibroId: string): Promise<{ venceEl: string; avisos: string[] }>;
  /** @returns la solicitud de anulación; sale al confirmar la transacción. */
  pedir(operador: Operador, anulacion: { ventaId: string; motivo: string; anuladoEn: string }): Promise<string>;
  /** Si la solicitud se canceló sin salir: nadie va a contestar. */
  seCancelo(operador: Operador, solicitudId: string): Promise<boolean>;
}
