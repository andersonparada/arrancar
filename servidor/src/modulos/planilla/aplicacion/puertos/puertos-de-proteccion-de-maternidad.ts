import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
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
}

/**
 * Lo que la terminación y la ficha preguntan **sin** tener el permiso de ver el dato: solo ids y un sí o un no, por
 * funciones de la base que filtran por empresa. Nunca devuelve fechas, juzgado ni expediente.
 */
export interface ConsultaDeProteccionDeMaternidad {
  /** Las protecciones que rigen en la fecha para esas personas; dice si ya tienen la autorización judicial anotada. */
  protegidasEn(trabajadorIds: string[], fecha: string): Promise<ProteccionEnFecha[]>;
  /** De esas personas, las que tienen algún registro (aunque esté anulado o vencido): su ficha no se elimina. */
  conRegistro(trabajadorIds: string[]): Promise<string[]>;
}

/** Los ajustes de la empresa para las protecciones (`planilla.terminacion.*` y `planilla.lactancia.*`). */
export interface PoliticaDeProteccionDeMaternidad {
  /** Los meses que se proponen de lactancia: el mayor entre la cifra de la ley y lo que la empresa alargó; `null` sin cifra. */
  mesesDeLactancia(contexto: ContextoEmpresa, fecha: string): Promise<number | null>;
}
