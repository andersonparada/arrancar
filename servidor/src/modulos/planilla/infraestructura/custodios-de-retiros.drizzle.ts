import { and, eq, inArray } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios } from '../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { resolutorDeAccesoDeUsuarios } from '../../core/identidad/contexto.js';
import { usuarios } from '../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { accesosALocalidades } from '../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { CustodiosDeRetiros } from '../aplicacion/puertos/puertos-de-pagos.js';
import { accesosAGruposDePago } from './persistencia/accesos-a-grupos-de-pago.tablas.js';
import { ALCANCE_DE_GRUPOS } from './persistencia/alcance-de-grupos.js';
import { descuentosProgramados } from './persistencia/descuentos-programados.tablas.js';
import { recibos } from './persistencia/recibos.tablas.js';

const PERMISO_DE_PAGAR = 'planilla.pagos.pagar';

/** Los permisos y el alcance del usuario, con el mismo cálculo que arma su sesión; `null` si no puede pagar. */
async function accesoDe(usuarioId: string, empresaId: string) {
  const sesion = { id: usuarioId, usuario: '', nombre: '', esSuperacceso: false };
  const acceso = await resolutorDeAccesoDeUsuarios.resolver(sesion, empresaId);
  return acceso?.permisos.has(PERMISO_DE_PAGAR) ? acceso : null;
}

/** Lee de `core`: el usuario debe estar activo y entrar a la empresa del contexto. */
export class CustodiosDeRetirosDrizzle implements CustodiosDeRetiros {
  async nombreDelUsuario(usuarioId: string): Promise<string | null> {
    const { empresaId } = contextoEnCurso();
    const [fila] = await transaccionEnCurso()
      .select({ nombres: usuarios.nombres, apellidos: usuarios.apellidos })
      .from(usuarios)
      .innerJoin(empresaUsuarios, eq(empresaUsuarios.usuarioId, usuarios.id))
      .where(and(eq(usuarios.id, usuarioId), eq(usuarios.activo, true), eq(empresaUsuarios.empresaId, empresaId)));
    return fila ? `${fila.nombres} ${fila.apellidos}`.trim() : null;
  }

  /** Los permisos y el alcance salen del mismo cálculo que arma su sesión; las asignaciones, de las tablas de accesos. */
  async puedeEntregar(
    usuarioId: string,
    reciboIds: readonly string[],
    descuentoIds: readonly string[] = [],
  ): Promise<boolean> {
    const { empresaId } = contextoEnCurso();
    const acceso = await accesoDe(usuarioId, empresaId);
    if (!acceso) return false;
    if (reciboIds.length + descuentoIds.length === 0) return true;
    const total = new Set(acceso.recursosAlcanceTotal);
    const filas = await this.ubicaciones(reciboIds, descuentoIds);
    const localidades = total.has(ALCANCE_DE_LOCALIDADES.recurso) || (await this.cubreLocalidades(usuarioId, filas));
    const grupos = total.has(ALCANCE_DE_GRUPOS.recurso) || (await this.cubreGrupos(usuarioId, filas));
    return localidades && grupos;
  }

  private async ubicaciones(reciboIds: readonly string[], descuentoIds: readonly string[]) {
    const deRecibos = await transaccionEnCurso()
      .select({ localidadId: recibos.localidadId, grupoDePagoId: recibos.grupoDePagoId })
      .from(recibos)
      .where(inArray(recibos.id, [...reciboIds]));
    const deAnticipos = await transaccionEnCurso()
      .select({
        localidadId: descuentosProgramados.localidadId,
        grupoDePagoId: descuentosProgramados.grupoDePagoId,
      })
      .from(descuentosProgramados)
      .where(inArray(descuentosProgramados.id, [...descuentoIds]));
    return [...deRecibos, ...deAnticipos];
  }

  private async cubreLocalidades(usuarioId: string, filas: { localidadId: string }[]): Promise<boolean> {
    const pedidas = new Set(filas.map(({ localidadId }) => localidadId));
    const asignadas = await transaccionEnCurso()
      .select({ id: accesosALocalidades.localidadId })
      .from(accesosALocalidades)
      .where(and(eq(accesosALocalidades.usuarioId, usuarioId), inArray(accesosALocalidades.localidadId, [...pedidas])));
    return asignadas.length === pedidas.size;
  }

  private async cubreGrupos(usuarioId: string, filas: { grupoDePagoId: string }[]): Promise<boolean> {
    const pedidos = new Set(filas.map(({ grupoDePagoId }) => grupoDePagoId));
    const asignados = await transaccionEnCurso()
      .select({ id: accesosAGruposDePago.grupoDePagoId })
      .from(accesosAGruposDePago)
      .where(
        and(eq(accesosAGruposDePago.usuarioId, usuarioId), inArray(accesosAGruposDePago.grupoDePagoId, [...pedidos])),
      );
    return asignados.length === pedidos.size;
  }
}
