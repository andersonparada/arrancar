import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  NotaRechazadaSinEfecto,
  ReceptorDelDte,
} from '../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { PedidoDeEmisionDeNuevo } from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { DecisionDeNotaRechazada, OrigenDeNotaRechazada } from '../../dominio/nota-rechazada-por-la-sat.js';

export interface NotaRechazadaNueva {
  empresaId: string;
  origen: OrigenDeNotaRechazada;
  /** La nota de venta o el trámite de la devolución que la pidió. */
  origenId: string;
  tipoDte: string;
  /** La que la SAT rechazó. */
  solicitudId: string;
  certificacionId: string;
  documentoDeLibroId: string;
}

export interface NotaRechazadaGuardada extends NotaRechazadaNueva {
  id: string;
  sinRebajarEn: Date | null;
  decision: DecisionDeNotaRechazada | null;
  motivo: string | null;
  nuevaSolicitudId: string | null;
  nuevaCertificacionId: string | null;
  errorDeLaNueva: string | null;
  /** Lo que quedó por revisar a mano al dejar de rebajar. */
  avisos: string[];
}

export interface CambiosDeNotaRechazada {
  avisos?: string[];
  sinRebajarEn?: Date;
  decision?: DecisionDeNotaRechazada;
  motivo?: string;
  decididaPor?: string;
  decididaEn?: Date;
  autorizadorId?: string | null;
  nuevaSolicitudId?: string | null;
  nuevaCertificacionId?: string;
  errorDeLaNueva?: string | null;
}

export interface NotasRechazadas {
  /** `null` si esa solicitud ya estaba anotada. */
  crear(nueva: NotaRechazadaNueva): Promise<string | null>;
  /** La que se pidió de nuevo con esa solicitud, tomada. */
  deLaNueva(solicitudId: string): Promise<NotaRechazadaGuardada | null>;
  /** Las de las notas y devoluciones de una venta, de la más nueva a la más vieja. */
  deLaVenta(ventaId: string): Promise<NotaRechazadaGuardada[]>;
  anotar(id: string, cambios: CambiosDeNotaRechazada): Promise<void>;
}

/** El documento del Libro de ventas de la nota rechazada, con lo que hace falta para registrar la que la reemplaza. */
export interface NotaEnElLibro {
  id: string;
  serie: string;
  numero: string;
  totalCentavos: number;
  fechaEmision: string;
  clienteId: string;
  receptor: ReceptorDelDte;
  facturaId: string;
  fechaDeLaFactura: string;
  lineas: {
    conceptoDeIngresoId: string;
    descripcion: string | null;
    totalCentavos: number;
    claseFiscal: 'gravada' | 'exenta' | 'exportacion' | 'no_afecta';
  }[];
}

export interface LecturasDeNotasRechazadas {
  /** La certificación de la nota que salió con esa solicitud; `null` si no es de una nota registrada. */
  certificacionDe(
    solicitudId: string,
  ): Promise<{ id: string; tipoDte: string; documentoDeLibroId: string; serie: string; numero: string } | null>;
  certificacion(id: string): Promise<{ serie: string; numero: string } | null>;
  enElLibro(documentoId: string): Promise<NotaEnElLibro>;
}

/** Lo que se le pide a Libro de ventas y a Factura electrónica; corre en la transacción de quien manda. */
export interface OrdenesDeNotasRechazadas {
  dejarSinEfecto(operador: Operador, datos: NotaRechazadaSinEfecto): Promise<{ hecho: boolean; avisos: string[] }>;
  emitirDeNuevo(operador: Operador, datos: PedidoDeEmisionDeNuevo): Promise<{ solicitudId: string }>;
  /** La rechazada deja de pedir que alguien haga algo. */
  resolver(operador: Operador, recurso: string, documentoId: string): Promise<void>;
}
