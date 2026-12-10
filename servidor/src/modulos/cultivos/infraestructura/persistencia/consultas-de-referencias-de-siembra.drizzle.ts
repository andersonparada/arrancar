import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { LocalidadParaElegirDto, ParcelaParaSembrarDto } from '../../aplicacion/dto/catalogos.dto.js';
import type { ConsultasDeReferenciasDeSiembra } from '../../aplicacion/puertos/consultas-de-referencias-de-siembra.js';

/** Lee de Empresas y de Parcelas lo que Cultivos ofrece para elegir, con la seguridad de cada tabla. */
export class ConsultasDeReferenciasDeSiembraDrizzle implements ConsultasDeReferenciasDeSiembra {
  localidades(): Promise<LocalidadParaElegirDto[]> {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre })
      .from(localidades)
      .where(eq(localidades.activo, true))
      .orderBy(asc(localidades.nombre));
  }

  parcelas(): Promise<ParcelaParaSembrarDto[]> {
    return transaccionEnCurso()
      .select({
        id: parcelas.id,
        codigo: parcelas.codigo,
        nombre: parcelas.nombre,
        localidadId: parcelas.localidadId,
        superficieUtilM2: parcelas.superficieUtilM2,
        activo: parcelas.activo,
      })
      .from(parcelas)
      .where(eq(parcelas.activo, true))
      .orderBy(asc(parcelas.codigo));
  }
}
