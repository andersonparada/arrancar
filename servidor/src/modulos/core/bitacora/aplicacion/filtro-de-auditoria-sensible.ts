import type { RecursosSensibles } from './puertos/recursos-sensibles.js';

/** Lo mínimo que un lector de `core.auditoria` necesita para poder filtrar sus entradas. */
export interface EntradaFiltrable {
  recurso: string;
  anterior: unknown;
}

/**
 * Regla del core para todo lector de `core.auditoria`: de los recursos con datos sensibles, `anterior` solo se
 * entrega a quien tiene el permiso que el módulo indicó; los demás ven que hubo el cambio, no su contenido.
 */
export class FiltroDeAuditoriaSensible {
  constructor(private readonly recursos: RecursosSensibles) {}

  /** Devuelve las entradas con `anterior` en `null` donde `permisos` no alcance. */
  filtrar<T extends EntradaFiltrable>(entradas: readonly T[], permisos: ReadonlySet<string>): T[] {
    return entradas.map((entrada) =>
      this.puedeVer(entrada.recurso, permisos) ? entrada : { ...entrada, anterior: null },
    );
  }

  puedeVer(recurso: string, permisos: ReadonlySet<string>): boolean {
    const exigido = this.recursos.permisoDe(recurso);
    return exigido === undefined || permisos.has(exigido);
  }
}
