import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { OrigenesDto } from '../../dto/origenes.dto.js';
import type { CatalogoDeOrigenes } from '../../puertos/catalogo-de-origenes.js';
import type { RepositorioPresupuestos } from '../../puertos/repositorio-presupuestos.js';
import type { OrigenesLigados, RepositorioOrigenes } from '../../puertos/repositorio-origenes.js';
import type { RepositorioRubros } from '../../puertos/repositorio-rubros.js';

export interface DependenciasDeOrigenes {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  rubros: RepositorioRubros;
  origenes: RepositorioOrigenes;
  catalogo: CatalogoDeOrigenes;
  modulosActivos: ModulosActivosDeLaCuenta;
  presupuestos: Pick<RepositorioPresupuestos, 'hayAprobados'>;
}

/** Qué clases de origen puede ver y elegir la cuenta según sus módulos. */
export interface OrigenesVisibles {
  cuentas: boolean;
  conceptos: boolean;
}

export async function origenesVisibles(
  modulos: ModulosActivosDeLaCuenta,
  operador: Operador,
): Promise<OrigenesVisibles> {
  const activos = await modulos.activosPara(operador.cuentaId);
  return { cuentas: activos.has('contabilidad'), conceptos: activos.has('libro-de-compras') };
}

/** Los ids ligados con su código y nombre; lo que pertenece a un módulo apagado no se nombra. */
export async function describirOrigenes(
  catalogo: CatalogoDeOrigenes,
  visibles: OrigenesVisibles,
  { cuentaIds, conceptoIds }: OrigenesLigados,
): Promise<OrigenesDto> {
  const cuentas = visibles.cuentas ? await catalogo.cuentasPorId(cuentaIds) : [];
  return {
    cuentas: cuentas.map(({ id, codigo, nombre }) => ({ id, codigo, nombre })),
    conceptos: visibles.conceptos ? await catalogo.conceptosPorId(conceptoIds) : [],
  };
}
