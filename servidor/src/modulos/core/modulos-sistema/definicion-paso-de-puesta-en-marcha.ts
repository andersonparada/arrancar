import type { ContextoEmpresa } from '../compartido/aplicacion/contexto-empresa.js';

/** Paso de la guía «Primeros pasos» cuyo estado se calcula con los datos de la empresa activa. */
export interface DefinicionPasoDePuestaEnMarcha {
  /** `<modulo>.<paso>`, p. ej. `empresas.nit`. La misma clave usa el cliente para sus textos. */
  clave: string;
  /**
   * Permisos que se exigen **todos**: al menos el `.ver` del dato consultado y el de la acción a la que lleva. Cada
   * uno es del propio módulo, de `core`, de un módulo esencial o de un módulo del que depende. Sin ellos el paso no se
   * calcula ni se devuelve.
   */
  permisos: readonly string[];
  /**
   * Corre dentro de la unidad de trabajo de **solo lectura** de la empresa activa, bajo RLS (`UnidadDeTrabajo.consultar`).
   * Es un `select exists(...)` sobre tablas de su módulo o de `core`: no usa el mediador, ni `for share` o
   * `for update`, ni `nextval`; nunca escribe ni devuelve conteos. Una tabla sin RLS por empresa (roles,
   * miembros) se filtra con la cuenta o la empresa del contexto, escrito en la consulta.
   */
  hecho(contexto: ContextoEmpresa): Promise<boolean>;
}
