import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ClaseDeTramite, EstadoDeTramite } from '../../dominio/tramite-fel.js';
import type { LineaDeFacturaDeUnaVenta } from '../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { SolicitudDeDevolucionDeVenta } from '../dto/devolucion-de-venta.dto.js';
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

/** Lo que se pidió al devolver con nota: al certificarse se registra esto (§8.5). */
export interface DatosDeLaDevolucion {
  solicitud: SolicitudDeDevolucionDeVenta;
  autorizadorId: string | null;
  aceptacionId: string | null;
  /** La huella del reparto, el medio y el turno autorizados. */
  huella: string;
  tipoDte: 'NCRE' | 'NABN';
  /** Las líneas que lleva la nota, para anotarlas en el libro tal como se certificaron. */
  lineasDeLaNota: LineaDeFacturaDeUnaVenta[];
}

export interface DatosDeLaExtemporanea {
  solicitud: SolicitudDeDevolucionDeVenta;
  devolucionId: string;
}

export interface TramiteFel<Datos = DatosDelTramite> {
  id: string;
  ventaId: string;
  clase: ClaseDeTramite;
  estado: EstadoDeTramite;
  /** Nula en la anulación extemporánea. */
  solicitudId: string | null;
  motivo: string;
  datos: Datos;
  porQueFalta: string | null;
  /** La nota ya certificada de una devolución por completar. */
  certificacionId: string | null;
}

export interface TramiteNuevo {
  id?: string;
  ventaId: string;
  cajaId: string;
  claseDeCaja: string;
  clase: ClaseDeTramite;
  motivo: string;
  datos: DatosDelTramite | DatosDeLaDevolucion | DatosDeLaExtemporanea;
  autorizacionId: string | null;
  solicitudId: string | null;
  estado?: EstadoDeTramite;
}

export interface CambiosDelTramite {
  estado?: EstadoDeTramite;
  porQueFalta?: string | null;
  certificacionId?: string;
  fiscalHechoEn?: Date;
  dineroHechoEn?: Date;
  mercaderiaHechaEn?: Date;
}

export interface TramitesFel {
  /** El que está en curso, bloqueado; `null` si la venta no tiene. */
  vivoDeLaVenta<Datos = DatosDelTramite>(ventaId: string): Promise<TramiteFel<Datos> | null>;
  /** El más nuevo de esa clase, en el estado que esté. */
  ultimoDeLaVenta(ventaId: string, clase: ClaseDeTramite): Promise<TramiteFel | null>;
  /** Sin bloquear, para saber de qué venta es. */
  porId(tramiteId: string): Promise<TramiteFel<DatosDeLaDevolucion> | null>;
  /** Las devoluciones con su nota ya certificada, de la más vieja a la más nueva. */
  conNotaDeLaVenta(ventaId: string): Promise<{ id: string }[]>;
  /** Las devoluciones cuya nota rechazó el certificador. */
  rechazadasDeLaVenta(ventaId: string): Promise<{ id: string }[]>;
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
  /** Lo que el Libro avisaría al anotar esa nota: para verlo antes de pedirla. No cambia nada. */
  avisosDeLaNota(
    operador: Operador,
    nota: { documentoId: string; tipoDte: 'NCRE' | 'NABN'; fechaEmision: string },
  ): Promise<{ avisos: string[] }>;
  /** @returns la solicitud de anulación; sale al confirmar la transacción. */
  pedir(operador: Operador, anulacion: { ventaId: string; motivo: string; anuladoEn: string }): Promise<string>;
  /** Las anulaciones que la SAT no aceptó dejan de pedir atención: alguien las vio o se pide otra. */
  atenderRechazadas(operador: Operador, ventaId: string): Promise<void>;
  /** Si la solicitud se canceló sin salir: nadie va a contestar. */
  seCancelo(operador: Operador, solicitudId: string): Promise<boolean>;
}

/** El aviso al dueño de que se anula la venta de un día anterior. Nunca impide la anulación. */
export interface AvisoDeAnulacionDelPasado {
  avisar(
    operador: Operador,
    venta: { id: string; numeroImpreso: string | null; fecha: string; total: string },
    motivo: string,
  ): Promise<void>;
}
