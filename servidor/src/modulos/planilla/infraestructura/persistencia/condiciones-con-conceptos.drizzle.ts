import { asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConceptoDeCondicionDto, CondicionDto } from '../../aplicacion/dto/trabajador.dto.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import type { condiciones } from './condiciones.tablas.js';
import { condicionDto } from './trabajadores.dtos.js';

interface LineaConNombre {
  linea: typeof conceptosDeCondicion.$inferSelect;
  codigo: string;
  nombre: string;
}

/** Las condiciones con el nombre de cada concepto, en el orden de las filas recibidas y los conceptos en el del recibo. */
export async function condicionesConConceptos(filas: Array<typeof condiciones.$inferSelect>): Promise<CondicionDto[]> {
  if (filas.length === 0) return [];
  const lineas = await transaccionEnCurso()
    .select({ linea: conceptosDeCondicion, codigo: conceptos.codigo, nombre: conceptos.nombre })
    .from(conceptosDeCondicion)
    .innerJoin(conceptos, eq(conceptosDeCondicion.conceptoId, conceptos.id))
    .where(
      inArray(
        conceptosDeCondicion.condicionId,
        filas.map(({ id }) => id),
      ),
    )
    .orderBy(asc(conceptos.ordenEnRecibo), asc(conceptos.codigo));
  return filas.map((fila) =>
    condicionDto(fila, lineas.filter(({ linea }) => linea.condicionId === fila.id).map(conceptoDeLaLinea)),
  );
}

const conceptoDeLaLinea = ({ linea, codigo, nombre }: LineaConNombre): ConceptoDeCondicionDto => ({
  conceptoId: linea.conceptoId,
  codigo,
  nombre,
  valor: linea.valor,
  cantidad: linea.cantidad,
  consentimientoEn: linea.consentimientoEn,
  delPuesto: linea.delPuesto,
});
