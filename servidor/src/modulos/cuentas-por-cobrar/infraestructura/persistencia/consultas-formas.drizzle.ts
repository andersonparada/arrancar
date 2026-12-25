import { and, asc, eq, inArray } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FormaDeVentaDto, NumeracionDeFormaDto } from '../../aplicacion/dto/forma-de-venta.dto.js';
import type { ConsultasFormas } from '../../aplicacion/puertos/puertos-de-formas.js';
import { mapeadorDeForma, type DetalleDeForma } from './forma-de-venta.mapeador.js';
import { SOLO_FORMAS_DEL_USUARIO } from './solo-formas-del-usuario.js';
import { formasDeVenta, formasPorCaja, formasPorUsuario } from './formas-de-venta.tablas.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';

/** Agrupa por forma las filas que traen `formaId`, quitándoselo a cada una. */
function agruparPorForma<Fila extends { formaId: string | null }>(filas: readonly Fila[]) {
  const grupos = new Map<string, Omit<Fila, 'formaId'>[]>();
  for (const { formaId, ...resto } of filas) {
    if (formaId) grupos.set(formaId, [...(grupos.get(formaId) ?? []), resto]);
  }
  return grupos;
}

export class ConsultasFormasDrizzle implements ConsultasFormas {
  async listar(): Promise<FormaDeVentaDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(formasDeVenta)
      .where(SOLO_FORMAS_DEL_USUARIO)
      .orderBy(asc(formasDeVenta.nombre));
    const detalles = await this.detallesDe(filas.map((fila) => fila.id));
    return filas.map((fila) => mapeadorDeForma.aDto(fila, detalles(fila.id)));
  }

  async obtener(formaId: string): Promise<FormaDeVentaDto> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(formasDeVenta)
      .where(and(eq(formasDeVenta.id, formaId), SOLO_FORMAS_DEL_USUARIO));
    if (!fila) throw new RecursoNoEncontrado('La forma de venta');
    return mapeadorDeForma.aDto(fila, (await this.detallesDe([formaId]))(formaId));
  }

  /** Las cajas, los usuarios y las numeraciones de varias formas de una vez. */
  private async detallesDe(ids: readonly string[]): Promise<(formaId: string) => DetalleDeForma> {
    if (ids.length === 0) return () => ({ cajas: [], usuarios: [], numeraciones: [] });
    const [cajas, usuarios, numeraciones] = [
      await this.cajasDe(ids),
      await this.usuariosDe(ids),
      await this.numeracionesDe(ids),
    ];
    return (formaId) => ({
      cajas: cajas.get(formaId) ?? [],
      usuarios: (usuarios.get(formaId) ?? []).map((u) => u.usuarioId),
      numeraciones: (numeraciones.get(formaId) ?? []) as NumeracionDeFormaDto[],
    });
  }

  private async cajasDe(ids: readonly string[]) {
    const filas = await transaccionEnCurso()
      .select({
        formaId: formasPorCaja.formaId,
        cajaId: formasPorCaja.cajaId,
        predeterminada: formasPorCaja.predeterminada,
      })
      .from(formasPorCaja)
      .where(inArray(formasPorCaja.formaId, [...ids]))
      .orderBy(asc(formasPorCaja.cajaId));
    return agruparPorForma(filas);
  }

  private async usuariosDe(ids: readonly string[]) {
    const filas = await transaccionEnCurso()
      .select({ formaId: formasPorUsuario.formaId, usuarioId: formasPorUsuario.usuarioId })
      .from(formasPorUsuario)
      .where(inArray(formasPorUsuario.formaId, [...ids]))
      .orderBy(asc(formasPorUsuario.usuarioId));
    return agruparPorForma(filas);
  }

  private async numeracionesDe(ids: readonly string[]) {
    const filas = await transaccionEnCurso()
      .select({
        formaId: numeracionesDeControl.formaId,
        id: numeracionesDeControl.id,
        nombre: numeracionesDeControl.nombre,
        prefijo: numeracionesDeControl.prefijo,
        cajaId: numeracionesDeControl.cajaId,
        activa: numeracionesDeControl.activa,
      })
      .from(numeracionesDeControl)
      .where(inArray(numeracionesDeControl.formaId, [...ids]))
      .orderBy(asc(numeracionesDeControl.nombre));
    return agruparPorForma(filas);
  }
}
