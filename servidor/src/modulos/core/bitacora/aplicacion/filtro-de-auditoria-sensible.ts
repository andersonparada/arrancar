import type { RecursosSensibles } from './puertos/recursos-sensibles.js';

/** Lo mínimo que un lector de `core.auditoria` necesita para poder filtrar sus entradas. */
export interface EntradaFiltrable {
  recurso: string;
  anterior: unknown;
  /** Motivo escrito por quien hizo el cambio: en un recurso sensible también puede revelar el dato. */
  motivo?: string | null;
}

/**
 * Regla del core para todo lector de `core.auditoria`: de los recursos con datos sensibles, `anterior` y `motivo` solo
 * se entregan a quien tiene el permiso que el módulo indicó; los demás ven que hubo el cambio, no su contenido, o ni
 * siquiera eso si el recurso declara `ocultarExistencia`.
 */
export class FiltroDeAuditoriaSensible {
  constructor(private readonly recursos: RecursosSensibles) {}

  /**
   * Devuelve las entradas sin contenido (`anterior` y `motivo` en `null`) donde `permisos` no alcance, y sin las ocultas.
   * `vistosPorEntero` son los recursos de `exigeVerTodo` que este usuario puede leer; sin él salen sin contenido.
   */
  filtrar<T extends EntradaFiltrable>(
    entradas: readonly T[],
    permisos: ReadonlySet<string>,
    vistosPorEntero: ReadonlySet<string> = new Set(),
  ): T[] {
    const visible = (recurso: string) =>
      this.puedeVer(recurso, permisos) && (!this.recursos.exigeVerTodo(recurso) || vistosPorEntero.has(recurso));
    return entradas
      .filter((entrada) => this.puedeVer(entrada.recurso, permisos) || !this.recursos.ocultaExistencia(entrada.recurso))
      .map((entrada) => (visible(entrada.recurso) ? entrada : sinContenido(entrada)));
  }

  /** Solo el permiso; para `exigeVerTodo` use `filtrar`. */
  puedeVer(recurso: string, permisos: ReadonlySet<string>): boolean {
    const exigido = this.recursos.permisoDe(recurso);
    return exigido === undefined || permisos.has(exigido);
  }
}

function sinContenido<T extends EntradaFiltrable>(entrada: T): T {
  const vista = { ...entrada, anterior: null };
  return 'motivo' in entrada ? { ...vista, motivo: null } : vista;
}
