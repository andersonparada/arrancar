import { and, asc, desc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import type { BodegaParaCosecharDto, UltimaBodegaDeCosechaDto } from '../../aplicacion/dto/catalogos.dto.js';
import type { ConsultasDeBodegasParaCosechar } from '../../aplicacion/puertos/consultas-de-bodegas-para-cosechar.js';
import { cosechas } from './cosechas.tablas.js';
import { renglonesDeCosecha } from './renglones-de-cosecha.tablas.js';

/** Lee las bodegas para cosechar con la seguridad por alcance de Inventarios (S-6) y de las cosechas. */
export class ConsultasDeBodegasParaCosecharDrizzle implements ConsultasDeBodegasParaCosechar {
  bodegas(): Promise<BodegaParaCosecharDto[]> {
    return transaccionEnCurso()
      .select({ id: bodegas.id, nombre: bodegas.nombre })
      .from(bodegas)
      .where(eq(bodegas.activo, true))
      .orderBy(asc(bodegas.nombre));
  }

  ultimasDelUsuario(usuarioId: string): Promise<UltimaBodegaDeCosechaDto[]> {
    return transaccionEnCurso()
      .selectDistinctOn([cosechas.cicloId, renglonesDeCosecha.articuloId], {
        cicloId: cosechas.cicloId,
        articuloId: renglonesDeCosecha.articuloId,
        bodegaId: cosechas.bodegaId,
      })
      .from(cosechas)
      .innerJoin(renglonesDeCosecha, eq(renglonesDeCosecha.cosechaId, cosechas.id))
      .where(and(eq(cosechas.creadoPor, usuarioId), eq(cosechas.estado, 'vigente')))
      .orderBy(cosechas.cicloId, renglonesDeCosecha.articuloId, desc(cosechas.fecha), desc(cosechas.creadoEn));
  }
}
