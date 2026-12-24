import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { DescuentoCambiado } from './puertos-de-descuentos.js';
import type { ReglasDeEmbargo } from '../../dominio/calculo/entrada.js';

/** Las claves de `planilla.finiquito.*` y `planilla.embargos.*` que miden los descuentos del finiquito (§23.5, PL-8f). */
export interface PoliticaDeDescuentosDelFiniquito {
  saldoDeAnticipos: 'descontar' | 'conservar';
  anticipoContraAguinaldoYBono14: 'con_autorizacion' | 'nunca';
  /** Nulo: rige el porcentaje del embargo común. */
  limiteDeVoluntariosPct: number | null;
  /** `planilla.embargos.dias_para_salario_equivalente`: la ventana con que se mide el salario de quien cobra a destajo. */
  diasParaSalarioEquivalente: number;
  embargos: ReglasDeEmbargo;
}

export interface PoliticasDeDescuentosDelFiniquito {
  leer(contexto: ContextoEmpresa): Promise<PoliticaDeDescuentosDelFiniquito>;
  /** `planilla.embargos.al_terminar_la_relacion`: qué pasa con los embargos vigentes al aprobar el finiquito. */
  alTerminarLaRelacion(contexto: ContextoEmpresa): Promise<'conservar' | 'terminar'>;
}

/** Lo que Planilla hace con los embargos de quien se liquida al aprobar el finiquito (PL-8f). */
export interface CierreDeEmbargosAlTerminar {
  /** Termina los embargos vigentes de quienes liquida el finiquito aprobado (salvo con otra relación abierta); devuelve cada uno con cómo estaba antes. */
  terminarEmbargosDe(planillaId: string): Promise<DescuentoCambiado[]>;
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

/** Lo ordinario que una persona devengó en la ventana: lo que se compara con el mínimo si cobra a destajo o por tarea. */
export interface OrdinarioDeLaVentana {
  /** Centavos de las líneas de ingreso por jornada que cuentan para el mínimo, sin séptimos, asuetos ni especie. */
  dinero: number;
  /** Centavos de la especie de alimentos del campo, sin tope. */
  especie: number;
  /** De `dinero`, lo que son complementos al mínimo y al jornal: el tope de la especie no los cuenta. */
  complementos?: number;
  /** Los días efectivamente trabajados en esos recibos, en texto con dos decimales. */
  diasTrabajados: string;
}

export interface LectorDeOrdinarioDeLaVentana {
  /** Por persona, lo ordinario de los recibos aprobados que tocan los `dias` anteriores a su fecha de fin; sin recibos, no aparece. */
  de(
    personas: readonly { trabajadorId: string; fechaDeFin: string }[],
    dias: number,
  ): Promise<Map<string, OrdinarioDeLaVentana>>;
}

/** Lo que el finiquito consideró de cada embargo y lo que hay al pagarlo (PL-8b). */
export interface EmbargosDelFiniquito {
  /** Al calcular un finiquito, guarda la huella de los embargos que entran; en otra planilla no hace nada. */
  anotarConsiderados(planillaId: string): Promise<void>;
  /**
   * Los recibos de finiquito con un embargo que entra y no se consideró, o que cambió lo que se retiene. No depende de la
   * localidad ni del grupo de quien paga.
   */
  recibosSinConsiderar(reciboIds: readonly string[]): Promise<string[]>;
}
