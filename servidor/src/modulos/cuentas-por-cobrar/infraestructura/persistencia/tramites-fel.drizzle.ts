import { and, asc, desc, eq, inArray, or } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

import type {
  CambiosDelTramite,
  DatosDeLaDevolucion,
  DatosDelTramite,
  TramiteFel,
  TramiteNuevo,
  TramitesFel,
} from '../../aplicacion/puertos/puertos-de-tramites-fel.js';
import { ESTADOS_DE_TRAMITE_VIVO, type ClaseDeTramite } from '../../dominio/tramite-fel.js';
import { tramitesFel } from './tramites-fel.tablas.js';

const COLUMNAS = {
  id: tramitesFel.id,
  ventaId: tramitesFel.ventaId,
  clase: tramitesFel.clase,
  estado: tramitesFel.estado,
  solicitudId: tramitesFel.solicitudId,
  motivo: tramitesFel.motivo,
  datos: tramitesFel.datos,
  porQueFalta: tramitesFel.porQueFalta,
  certificacionId: tramitesFel.certificacionId,
};

export class TramitesFelDrizzle implements TramitesFel {
  async vivoDeLaVenta<Datos>(ventaId: string): Promise<TramiteFel<Datos> | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(tramitesFel)
      .where(and(eq(tramitesFel.ventaId, ventaId), inArray(tramitesFel.estado, [...ESTADOS_DE_TRAMITE_VIVO])))
      .for('update');
    return (fila as TramiteFel<Datos> | undefined) ?? null;
  }

  async ultimoDeLaVenta(ventaId: string, clase: ClaseDeTramite): Promise<TramiteFel | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(tramitesFel)
      .where(and(eq(tramitesFel.ventaId, ventaId), eq(tramitesFel.clase, clase)))
      .orderBy(desc(tramitesFel.creadoEn))
      .limit(1);
    return (fila as TramiteFel | undefined) ?? null;
  }

  async porId(tramiteId: string): Promise<TramiteFel<DatosDeLaDevolucion> | null> {
    const [fila] = await transaccionEnCurso().select(COLUMNAS).from(tramitesFel).where(eq(tramitesFel.id, tramiteId));
    return (fila as TramiteFel<DatosDeLaDevolucion> | undefined) ?? null;
  }

  conNotaDeLaVenta(ventaId: string): Promise<{ id: string }[]> {
    const conNota = or(eq(tramitesFel.estado, 'hecho'), eq(tramitesFel.estado, 'por_completar'));
    return transaccionEnCurso()
      .select({ id: tramitesFel.id })
      .from(tramitesFel)
      .where(and(eq(tramitesFel.ventaId, ventaId), eq(tramitesFel.clase, 'devolver'), conNota))
      .orderBy(asc(tramitesFel.creadoEn));
  }

  rechazadasDeLaVenta(ventaId: string): Promise<{ id: string }[]> {
    const rechazada = and(eq(tramitesFel.clase, 'devolver'), eq(tramitesFel.estado, 'rechazado'));
    return transaccionEnCurso()
      .select({ id: tramitesFel.id })
      .from(tramitesFel)
      .where(and(eq(tramitesFel.ventaId, ventaId), rechazada));
  }

  async crear(nuevo: TramiteNuevo): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(tramitesFel)
      .values({ ...nuevo, datos: nuevo.datos as DatosDelTramite, empresaId: contextoEnCurso().empresaId })
      .returning({ id: tramitesFel.id });
    return fila!.id;
  }

  async anotar(tramiteId: string, cambios: CambiosDelTramite): Promise<void> {
    await transaccionEnCurso().update(tramitesFel).set(cambios).where(eq(tramitesFel.id, tramiteId));
  }
}
