import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { ReglasDeLactancia } from '../../dominio/reglas-de-proteccion-de-maternidad.js';
import type { ProteccionDeMaternidad } from '../../dominio/proteccion-de-maternidad.js';

/** Guarda las protecciones por embarazo y lactancia; solo lo usan los casos de uso que ya comprobaron el permiso. */
export interface RepositorioDeProtecciones {
  buscar(id: string): Promise<ProteccionDeMaternidad | null>;
  /** Todas las de la persona, también las anuladas, de la más reciente a la más antigua. */
  deLaPersona(trabajadorId: string): Promise<ProteccionDeMaternidad[]>;
  agregar(proteccion: ProteccionDeMaternidad): Promise<void>;
  guardar(proteccion: ProteccionDeMaternidad): Promise<void>;
}

/** Una protección que rige en una fecha: de quién es, su identificador (para la auditoría) y si ya tiene autorización. */
export interface ProteccionEnFecha {
  trabajadorId: string;
  proteccionId: string;
  autorizada: boolean;
  /** Hay autorización pero quedó firme después de la fecha de fin (no vale para esa terminación). */
  autorizacionPosterior: boolean;
}

/**
 * Lo que la terminación y la ficha preguntan **sin** tener el permiso de ver el dato: solo ids y un sí o un no, por
 * funciones de la base que filtran por empresa. Nunca devuelve fechas, juzgado ni expediente.
 */
export interface ConsultaDeProteccionDeMaternidad {
  /**
   * Las protecciones que rigen en la fecha para esas personas. Dice, registro por registro, si tiene autorización judicial y
   * si esta es de la relación que se termina (`relacionIds`): la de otra relación no cuenta.
   */
  protegidasEn(entrada: {
    trabajadorIds: string[];
    relacionIds: string[];
    fecha: string;
  }): Promise<ProteccionEnFecha[]>;
  /** Los identificadores de los registros de esas personas (aunque estén anulados o vencidos): su ficha no se elimina. Nunca fechas. */
  conRegistro(trabajadorIds: string[]): Promise<string[]>;
}

/** Los ajustes de la empresa para las protecciones (`planilla.terminacion.*` y `planilla.lactancia.*`). */
export interface PoliticaDeProteccionDeMaternidad {
  /**
   * Las cifras de la lactancia en esa fecha: los días del descanso posnatal y los meses de la ley, y los meses con que se
   * propone (el mayor entre la ley y lo que la empresa alargó). `null` si falta alguna cifra de la ley.
   */
  reglasDeLactancia(contexto: ContextoEmpresa, fecha: string): Promise<ReglasDeLactancia | null>;
}
