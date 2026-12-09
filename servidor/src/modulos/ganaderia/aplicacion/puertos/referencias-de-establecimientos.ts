/** Una localidad (finca) que el operador ve, como la necesita Ganadería. */
export interface LocalidadVisible {
  id: string;
  codigo: string;
  nombre: string;
}

/**
 * Las localidades de Empresas que el operador ve (la seguridad por alcance oculta las demás). Corre dentro de la
 * unidad de trabajo de quien la usa.
 */
export interface LocalidadesVisibles {
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve: es el mismo error en los dos casos. */
  exigir(localidadId: string): Promise<void>;
  listar(): Promise<LocalidadVisible[]>;
}

/** Lo que Ganadería lee de los terceros de la cuenta (el módulo de Terceros es esencial para Parcelas). */
export interface TercerosDeLaCuenta {
  /**
   * El nombre con que se muestra el tercero.
   * @throws RecursoNoEncontrado si no existe o es de otra cuenta.
   */
  nombreDe(terceroId: string): Promise<string>;
}
