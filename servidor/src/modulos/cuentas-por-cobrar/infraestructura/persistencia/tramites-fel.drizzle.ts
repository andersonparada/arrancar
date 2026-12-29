import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

import type {
  CambiosDelTramite,
  TramiteFel,
  TramiteNuevo,
  TramitesFel,
} from '../../aplicacion/puertos/puertos-de-tramites-fel.js';
import { ESTADOS_DE_TRAMITE_VIVO } from '../../dominio/tramite-fel.js';
import { tramitesFel } from './tramites-fel.tablas.js';

const COLUMNAS = {
  id: tramitesFel.id,
  ventaId: tramitesFel.ventaId,
  estado: tramitesFel.estado,
  solicitudId: tramitesFel.solicitudId,
  motivo: tramitesFel.motivo,
  datos: tramitesFel.datos,
  porQueFalta: tramitesFel.porQueFalta,
};

export class TramitesFelDrizzle implements TramitesFel {
  async vivoDeLaVenta(ventaId: string): Promise<TramiteFel | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(tramitesFel)
      .where(and(eq(tramitesFel.ventaId, ventaId), inArray(tramitesFel.estado, [...ESTADOS_DE_TRAMITE_VIVO])))
      .for('update');
    return fila ?? null;
  }

  async ultimoDeLaVenta(ventaId: string): Promise<TramiteFel | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(tramitesFel)
      .where(eq(tramitesFel.ventaId, ventaId))
      .orderBy(desc(tramitesFel.creadoEn))
      .limit(1);
    return fila ?? null;
  }

  async crear(nuevo: TramiteNuevo): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(tramitesFel)
      .values({ ...nuevo, empresaId: contextoEnCurso().empresaId })
      .returning({ id: tramitesFel.id });
    return fila!.id;
  }

  async anotar(tramiteId: string, cambios: CambiosDelTramite): Promise<void> {
    await transaccionEnCurso().update(tramitesFel).set(cambios).where(eq(tramitesFel.id, tramiteId));
  }
}
