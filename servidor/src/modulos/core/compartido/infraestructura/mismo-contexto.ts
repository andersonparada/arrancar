import type { ContextoEmpresa } from '../aplicacion/contexto-empresa.js';

/** Si dos contextos son el mismo: empresa, cuenta, usuario y alcance (para unir una unidad de trabajo anidada, que usa las lecturas reservadas de la externa). */
export function mismoContexto(a: ContextoEmpresa, b: ContextoEmpresa): boolean {
  const lista = (recursos?: readonly string[]) => [...(recursos ?? [])].sort().join(',');
  return (
    a.empresaId === b.empresaId &&
    a.cuentaId === b.cuentaId &&
    a.usuarioId === b.usuarioId &&
    lista(a.recursosAlcanceTotal) === lista(b.recursosAlcanceTotal) &&
    lista(a.recursosParaAsignar) === lista(b.recursosParaAsignar) &&
    Boolean(a.sinAsignarAlCrear) === Boolean(b.sinAsignarAlCrear)
  );
}
