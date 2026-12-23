import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { accesosABodegas } from '../../../inventarios/infraestructura/persistencia/accesos-a-bodegas.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import type { CajaSinSuBodega } from '../../aplicacion/dto/avisos-de-accesos.dto.js';
import type { BodegasDeLasCajas } from '../../aplicacion/puertos/bodegas-de-las-cajas.js';
import { accesosACajas } from './accesos-a-cajas.tablas.js';
import { cajas } from './cajas.tablas.js';

export class BodegasDeLasCajasDrizzle implements BodegasDeLasCajas {
  async sinAsignar(usuarioId: string): Promise<CajaSinSuBodega[]> {
    return transaccionEnCurso()
      .select({ cajaId: cajas.id, caja: cajas.nombre, bodega: bodegas.nombre })
      .from(accesosACajas)
      .innerJoin(cajas, eq(cajas.id, accesosACajas.cajaId))
      .leftJoin(bodegas, eq(bodegas.id, cajas.bodegaId))
      .leftJoin(
        accesosABodegas,
        and(eq(accesosABodegas.bodegaId, cajas.bodegaId), eq(accesosABodegas.usuarioId, usuarioId)),
      )
      .where(and(eq(accesosACajas.usuarioId, usuarioId), isNotNull(cajas.bodegaId), isNull(accesosABodegas.usuarioId)))
      .orderBy(asc(cajas.nombre));
  }
}
