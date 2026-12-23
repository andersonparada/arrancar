import type { CobroConSaldo } from '../../dominio/saldo-a-favor.js';

export interface AplicacionNuevaDeSaldo {
  cobroId: string;
  cargoId: string;
  clienteId: string;
  montoCentavos: number;
  fecha: string;
  cruceId: string | null;
}

export interface AplicacionDeSaldo extends AplicacionNuevaDeSaldo {
  id: string;
  vigente: boolean;
}

/** Los recibos vistos por lo que les queda a favor del cliente, y sus aplicaciones. */
export interface SaldosDeCobros {
  /** El recibo con la fila bloqueada para este caso de uso y lo que le queda libre; `null` si no existe. */
  bloquear(cobroId: string): Promise<CobroConSaldo | null>;
  /** Los recibos vigentes del cliente con algo a favor, los más viejos primero (sin bloquear). */
  conSaldoDelCliente(clienteId: string): Promise<CobroConSaldo[]>;
  cargosAplicados(cobroId: string): Promise<string[]>;
  agregarAplicaciones(nuevas: readonly AplicacionNuevaDeSaldo[]): Promise<void>;
  /** Con `bloquear` deja la fila para este caso de uso. */
  buscarAplicacion(id: string, bloquear: boolean): Promise<AplicacionDeSaldo | null>;
  desactivarAplicacion(id: string): Promise<void>;
  /** Las aplicaciones vigentes de recibos a un cargo, en orden de recibo. */
  aplicacionesDelCargo(cargoId: string): Promise<AplicacionDeSaldo[]>;
  /**
   * Bloquea, en orden de id, los recibos aplicados a lo que se ingresó desde «sin auxiliar» de un documento del libro.
   * Va antes de bloquear los cargos: es el mismo orden que al aplicar y quitar un saldo a favor.
   */
  bloquearCobrosDelDocumento(documentoDeLibroId: string): Promise<void>;
}

export interface CruceNuevo {
  numero: number;
  anioDeNumero: number;
  clienteId: string;
  cobroId: string;
  cargoId: string;
  montoCentavos: number;
  fecha: string;
  motivo: string;
}

export interface Cruce extends CruceNuevo {
  id: string;
  estado: 'vigente' | 'anulado';
}

export interface AnulacionConMotivo {
  anuladoPor: string;
  motivo: string;
}

export interface RepositorioDeCruces {
  agregar(nuevo: CruceNuevo): Promise<Cruce>;
  buscar(id: string): Promise<Cruce | null>;
  anular(id: string, anulacion: AnulacionConMotivo): Promise<void>;
}
