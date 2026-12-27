import { areteONombre } from './arete-o-nombre.js';
import { and, desc, eq, gte, inArray, lte, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BajaLeida, FiltroDeBajas } from '../../aplicacion/dto/baja.dto.js';
import type { ConsultasBajas } from '../../aplicacion/puertos/consultas-de-salidas.js';
import type { ClaseDeDocumento } from '../../dominio/tipos-de-salida.js';
import { animales } from './animales.tablas.js';
import { bajas } from './bajas.tablas.js';
import { documentosDeRespaldo } from './documentos-de-respaldo.tablas.js';
import { movimientosDeLote } from './movimientos-de-lote.tablas.js';
import { ventas } from './ventas.tablas.js';

const columnas = {
  id: bajas.id,
  animalId: bajas.animalId,
  animalArete: areteONombre(animales),
  loteId: bajas.loteId,
  cabezas: bajas.cabezas,
  categoria: bajas.categoria,
  fecha: bajas.fecha,
  tipo: bajas.tipo,
  ventaId: bajas.ventaId,
  ventaNumero: ventas.numero,
  causa: bajas.causa,
  detalleDeCausa: bajas.detalleDeCausa,
  pesoKg: bajas.pesoKg,
  retiroForzado: bajas.retiroForzado,
  estado: bajas.estado,
  anuladoEn: bajas.anuladoEn,
  motivoDeAnulacion: bajas.motivoDeAnulacion,
  observaciones: bajas.observaciones,
};

/** Antes del límite de filas: solo los tipos que piden soporte (las ventas y los consumos nunca lo piden). */
const tiposQuePidenSoporte = (): SQL | undefined => inArray(bajas.tipo, ['muerte', 'robo', 'extravio']);

type Fila = Omit<BajaLeida, 'anuladoEn' | 'clasesDeDocumento'> & { anuladoEn: Date | null };

/** De quién es la baja: la finca, el animal y el tipo. */
const condicionesDeOrigen = ({ localidadId, animalId, tipo }: FiltroDeBajas): (SQL | undefined)[] => [
  // La baja de cabezas de un lote no tiene animal: su finca es la de su línea en el libro del lote.
  localidadId ? sql`coalesce(${animales.localidadId}, ${movimientosDeLote.localidadId}) = ${localidadId}` : undefined,
  animalId ? eq(bajas.animalId, animalId) : undefined,
  tipo ? eq(bajas.tipo, tipo) : undefined,
];

/** Cuándo y en qué estado; pedir las que no tienen soporte es pedir las vigentes de los tipos que lo necesitan. */
function condicionesDeEstadoYFecha({ desde, hasta, sinSoporte, estado }: FiltroDeBajas): (SQL | undefined)[] {
  const pedido = sinSoporte ? 'vigente' : estado;
  return [
    sinSoporte ? tiposQuePidenSoporte() : undefined,
    pedido ? eq(bajas.estado, pedido) : undefined,
    desde ? gte(bajas.fecha, desde) : undefined,
    hasta ? lte(bajas.fecha, hasta) : undefined,
  ];
}

const condicionesDe = (filtro: FiltroDeBajas): SQL | undefined =>
  and(...condicionesDeOrigen(filtro), ...condicionesDeEstadoYFecha(filtro));

/** Lee las bajas que la RLS deja ver, con las clases de documento que cada una tiene (el dominio calcula el soporte). */
export class ConsultasBajasDrizzle implements ConsultasBajas {
  async listar(filtro: FiltroDeBajas): Promise<BajaLeida[]> {
    const filas = await this.consulta()
      .where(condicionesDe(filtro))
      .orderBy(desc(bajas.fecha), desc(bajas.creadoEn))
      .limit(filtro.limite ?? 500);
    return this.conClases(filas);
  }

  async obtener(bajaId: string): Promise<BajaLeida> {
    const [baja] = await this.conClases(await this.consulta().where(eq(bajas.id, bajaId)));
    if (!baja) throw new RecursoNoEncontrado('La baja');
    return baja;
  }

  async deLaVenta(ventaId: string): Promise<BajaLeida[]> {
    return this.conClases(await this.consulta().where(eq(bajas.ventaId, ventaId)).orderBy(bajas.fecha));
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(bajas)
      .leftJoin(animales, eq(animales.id, bajas.animalId))
      .leftJoin(movimientosDeLote, eq(movimientosDeLote.bajaId, bajas.id))
      .leftJoin(ventas, eq(ventas.id, bajas.ventaId));
  }

  private async conClases(filas: Fila[]): Promise<BajaLeida[]> {
    if (filas.length === 0) return [];
    const documentos = await transaccionEnCurso()
      .select({ bajaId: documentosDeRespaldo.bajaId, clase: documentosDeRespaldo.clase })
      .from(documentosDeRespaldo)
      .where(
        inArray(
          documentosDeRespaldo.bajaId,
          filas.map((f) => f.id),
        ),
      );
    return filas.map(({ anuladoEn, ...baja }) => ({
      ...baja,
      anuladoEn: anuladoEn?.toISOString() ?? null,
      clasesDeDocumento: documentos.filter((d) => d.bajaId === baja.id).map((d) => d.clase as ClaseDeDocumento),
    }));
  }
}
