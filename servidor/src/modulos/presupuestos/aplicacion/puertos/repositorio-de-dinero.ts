import type { AccionDeSeguimiento } from '../../dominio/dinero/seguimiento.js';
import type { ClaseDeImpuesto } from '../../dominio/dinero/impuestos.js';

export interface SeguimientoNuevo {
  renglonId: string;
  accion: AccionDeSeguimiento;
  centavos: number;
  mesOrigen: string;
  mesNuevo: string | null;
  claveDeIdempotencia: string | null;
}

export interface SeguimientoRegistrado extends Omit<SeguimientoNuevo, 'claveDeIdempotencia'> {
  id: string;
}

export interface LlaveDeImpuesto {
  mes: string;
  clase: ClaseDeImpuesto;
}

export interface ImpuestoAnotado extends LlaveDeImpuesto {
  id: string;
  centavos: number;
  motivo: string | null;
}

export interface RepositorioDeDinero {
  /** Toma un turno por empresa: dos marcas a la vez no pueden quitar el mismo dinero. */
  tomarTurno(empresaId: string): Promise<void>;
  yaAnotado(claveDeIdempotencia: string): Promise<boolean>;
  agregarSeguimiento(nuevo: SeguimientoNuevo): Promise<string>;
  /** Nulo si no existe, es de otra empresa o ya se deshizo. */
  seguimientoVigente(id: string): Promise<SeguimientoRegistrado | null>;
  deshacerSeguimiento(id: string): Promise<void>;
  impuestoAnotado(llave: LlaveDeImpuesto): Promise<ImpuestoAnotado | null>;
  anotarImpuesto(llave: LlaveDeImpuesto, datos: { centavos: number; motivo: string | null }): Promise<string>;
  quitarImpuesto(id: string): Promise<void>;
}
