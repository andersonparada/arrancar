import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { ReglasDeEmbargo } from '../../dominio/calculo/entrada.js';

/** Las claves de `planilla.finiquito.*` y `planilla.embargos.*` que miden los descuentos del finiquito (§23.5, PL-8f). */
export interface PoliticaDeDescuentosDelFiniquito {
  saldoDeAnticipos: 'descontar' | 'conservar';
  anticipoContraAguinaldoYBono14: 'con_autorizacion' | 'nunca';
  /** Nulo: rige el porcentaje del embargo común. */
  limiteDeVoluntariosPct: number | null;
  embargos: ReglasDeEmbargo;
}

export interface PoliticasDeDescuentosDelFiniquito {
  leer(contexto: ContextoEmpresa): Promise<PoliticaDeDescuentosDelFiniquito>;
  /** `planilla.embargos.al_terminar_la_relacion`: qué pasa con los embargos vigentes al aprobar el finiquito. */
  alTerminarLaRelacion(contexto: ContextoEmpresa): Promise<'conservar' | 'terminar'>;
}

/** Lo que Planilla hace con los embargos de quien se liquida al aprobar el finiquito (PL-8f). */
export interface CierreDeEmbargosAlTerminar {
  /** Termina los embargos vigentes de quienes liquida el finiquito aprobado (salvo con otra relación abierta); devuelve sus ids. */
  terminarEmbargosDe(planillaId: string): Promise<string[]>;
}

/**
 * Si consta la autorización escrita del trabajador para que un anticipo tome su aguinaldo y su Bono 14. La guarda PL-FTa:
 * mientras no exista, la respuesta es siempre «no» y esos rubros no responden por el anticipo.
 */
export interface LectorDeAutorizacionDeAnticipos {
  autorizada(trabajadorId: string): Promise<boolean>;
}

/** El código del departamento de cada localidad, para buscar el salario mínimo de su circunscripción. */
export interface LectorDeDepartamentosDeLocalidades {
  codigos(localidadIds: readonly string[]): Promise<Map<string, string | null>>;
}
