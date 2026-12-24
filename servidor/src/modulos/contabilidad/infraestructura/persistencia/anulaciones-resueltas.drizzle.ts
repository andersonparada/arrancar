import { and, asc, eq, inArray, like } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AnulacionesResueltas, AnulacionResueltaAMano } from '../../aplicacion/puertos/anulaciones-resueltas.js';
import { EVENTOS_DE_ANULACION } from '../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { RESUELTO_A_MANO } from '../../dominio/hechos/estado-de-hecho.js';
import { hechos } from './hechos.tablas.js';

export class AnulacionesResueltasDrizzle implements AnulacionesResueltas {
  listar(): Promise<AnulacionResueltaAMano[]> {
    return transaccionEnCurso()
      .select({ nombre: hechos.nombre, fecha: hechos.fechaDelHecho })
      .from(hechos)
      .where(
        and(
          eq(hechos.estado, 'sin_partida'),
          inArray(hechos.nombre, [...EVENTOS_DE_ANULACION]),
          like(hechos.errorDetalle, `${RESUELTO_A_MANO}%`),
        ),
      )
      .orderBy(asc(hechos.fechaDelHecho));
  }
}
