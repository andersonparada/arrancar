import type { TipoDeLaborSinEnlace } from '../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';

/** Desde cuándo los jornales se anotan en «El día de la cuadrilla» (§10.3). */
export interface JornalesDePlanilla {
  /** `null`: se anotan en Cultivos (no hay fecha, el origen es Cultivos o Planilla está apagada). */
  rigeDesde(destino: { cuentaId: string; empresaId: string }): Promise<string | null>;
}

export interface CicloAbiertoDeLaFinca {
  cicloId: string;
  codigo: string;
  nombre: string;
  cultivo: string;
  siembraPlaneada: string;
  /** Con fecha si ya está cerrada: admite el trabajo de antes de su cierre. */
  cerradaEl: string | null;
  parcelas: { parcelaId: string; codigo: string; nombre: string; areaM2: string | null }[];
}

/** La fila de una labor de origen `planilla`: sin dinero. */
export interface LaborDelDiaNueva {
  id: string;
  empresaId: string;
  anio: number;
  numero: number;
  cicloId: string;
  localidadId: string;
  parcelaId: string | null;
  areaTrabajadaM2: string | null;
  fecha: string;
  tipoDeLaborId: string;
  rubroId: string;
  laborDelDiaId: string;
  jornales: string;
  unidad: string | null;
  unidades: string | null;
}

export interface GenteDeLaLabor {
  trabajadorId: string;
  nombre: string;
  parte: string;
  horas: string | null;
  unidades: string | null;
}

export interface RenglonDeGente extends GenteDeLaLabor {
  id: string;
}

export interface LaborDelDiaGuardada {
  id: string;
  laborDelDiaId: string;
  cicloId: string;
  localidadId: string;
  fecha: string;
}

export interface LaboresDelDia {
  /** Las abiertas y las que se cerraron en esa fecha o después. */
  ciclosParaLaFecha(localidadId: string, fecha: string): Promise<CicloAbiertoDeLaFinca[]>;
  /** Toma el ciclo: compartido si ya está en curso y en exclusiva solo para ponerlo en curso. */
  tomarCiclo(cicloId: string): Promise<{ nombre: string; fechaDeCierre: string | null } | null>;
  /** Los tipos de labor activos enlazados con esas labores de Planilla. */
  tiposEnlazados(): Promise<Map<string, { tipoDeLaborId: string; rubroId: string }>>;
  agregar(labores: LaborDelDiaNueva[]): Promise<void>;
  agregarGente(labor: { id: string; empresaId: string; localidadId: string }, gente: GenteDeLaLabor[]): Promise<void>;
  /** Las labores vigentes de esas tarjetas, tomadas. */
  vigentes(tarjetaIds: string[]): Promise<LaborDelDiaGuardada[]>;
  genteVigente(laborId: string): Promise<RenglonDeGente[]>;
  darDeBajaGente(renglonIds: string[]): Promise<void>;
  /** Vuelve a sumar los jornales y las unidades de la labor. */
  recalcular(laborId: string): Promise<void>;
  anular(laborId: string, datos: { fecha: string; motivo: string }): Promise<void>;
  pasarAplicaciones(anterior: string, nueva: string): Promise<void>;
  /** Los números de las aplicaciones vigentes que siguen en esas labores. */
  aplicacionesDe(laborIds: string[]): Promise<string[]>;
  /** Los números de las labores vigentes de ese día y finca con jornales anotados en Cultivos. */
  conJornalesDeCultivos(localidadId: string, fecha: string): Promise<string[]>;
}

export interface EnlacesDeTiposDeLabor {
  sinEnlace(): Promise<TipoDeLaborSinEnlace[]>;
  /** Los que ya tienen su labor en Planilla, activos o no. */
  enlazados(): Promise<{ tipoDeLaborId: string; nombre: string; laborId: string }[]>;
  /** `false` si el tipo ya tenía enlace, no existe o esa labor ya está enlazada con otro. */
  enlazar(tipoDeLaborId: string, laborId: string): Promise<boolean>;
}
