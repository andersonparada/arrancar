import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Inventario } from '../../../dominio/inventario.js';
import type { ConsultasInventarios, LectorDeActivosDelInventario } from '../../puertos/consultas-inventarios.js';
import type { LectorDeUbicaciones } from '../../puertos/lector-de-ubicaciones.js';
import type { RepositorioInventarios } from '../../puertos/repositorio-inventarios.js';

/** El recurso de la auditoría de los inventarios (§10.2). */
export const RECURSO_DE_INVENTARIOS = 'activos-fijos.inventarios';

/** El correlativo del número del inventario: uno por inventario, por año. */
export const CORRELATIVO_DE_INVENTARIOS = 'activos-fijos.inventarios';

/** Lo que usan los casos de uso del inventario físico. */
export interface DependenciasDeInventarios {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  correlativos: Correlativos;
  reloj: Reloj;
  repositorio: RepositorioInventarios;
  consultas: ConsultasInventarios;
  activosDelInventario: LectorDeActivosDelInventario;
  ubicaciones: LectorDeUbicaciones;
}

/** @throws RecursoNoEncontrado si el inventario no existe o no es de la empresa. */
export function exigirExistente(inventario: Inventario | null): Inventario {
  if (!inventario) throw new RecursoNoEncontrado('El inventario');
  return inventario;
}
