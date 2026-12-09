import { and, asc, desc, eq, gte, inArray, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type {
  AplicacionDto,
  FiltrosDeAplicaciones,
  RenglonDeAplicacionDto,
} from '../../aplicacion/dto/aplicacion.dto.js';
import type { ConsultasDeAplicaciones } from '../../aplicacion/puertos/aplicaciones.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { renglonesDeAplicacion } from './renglones-de-aplicacion.tablas.js';
import { rubros } from './rubros.tablas.js';

const COLUMNAS = {
  aplicacion: aplicaciones,
  cicloCodigo: ciclos.codigo,
  parcelaCodigo: parcelas.codigo,
  bodegaNombre: bodegas.nombre,
  rubroNombre: rubros.nombre,
};

type FilaDeAplicacion = {
  aplicacion: typeof aplicaciones.$inferSelect;
  cicloCodigo: string;
  parcelaCodigo: string | null;
  bodegaNombre: string;
  rubroNombre: string;
};

type FilaDeRenglon = {
  renglon: typeof renglonesDeAplicacion.$inferSelect;
  articuloCodigo: string;
  articuloNombre: string;
};

function condiciones(filtros: FiltrosDeAplicaciones): SQL[] {
  const lista: SQL[] = [];
  if (filtros.cicloId) lista.push(eq(aplicaciones.cicloId, filtros.cicloId));
  if (filtros.localidadId) lista.push(eq(aplicaciones.localidadId, filtros.localidadId));
  if (filtros.bodegaId) lista.push(eq(aplicaciones.bodegaId, filtros.bodegaId));
  if (filtros.desde) lista.push(gte(aplicaciones.fecha, filtros.desde));
  if (filtros.hasta) lista.push(sql`${aplicaciones.fecha} <= ${filtros.hasta}`);
  if (filtros.incluirAnuladas === false) lista.push(eq(aplicaciones.estado, 'vigente'));
  if (filtros.articuloId) {
    const conElInsumo = sql`exists (select 1 from ${renglonesDeAplicacion} r where r.aplicacion_id = ${aplicaciones.id} and r.articulo_id = ${filtros.articuloId})`;
    lista.push(conElInsumo);
  }
  return lista;
}

function renglonADto({ renglon, articuloCodigo, articuloNombre }: FilaDeRenglon): RenglonDeAplicacionDto {
  return {
    id: renglon.id,
    articuloId: renglon.articuloId,
    articuloCodigo,
    articuloNombre,
    loteId: renglon.loteId,
    cantidad: renglon.cantidad,
    cantidadOriginal: renglon.cantidadOriginal,
    unidadOriginalId: renglon.unidadOriginalId,
    movimientoId: renglon.movimientoId,
    costo: renglon.costo,
    dosisPorHectarea: renglon.dosisPorHectarea,
    diasDeCarencia: renglon.diasDeCarencia,
  };
}

/** Quién, dónde y cuándo se aplicó. */
function datosDeAplicacionDe(a: typeof aplicaciones.$inferSelect) {
  return {
    id: a.id,
    anio: a.anio,
    numero: a.numero,
    cicloId: a.cicloId,
    localidadId: a.localidadId,
    laborId: a.laborId,
    parcelaId: a.parcelaId,
    fecha: a.fecha,
    bodegaId: a.bodegaId,
    documentoDeInventarioId: a.documentoDeInventarioId,
    rubroId: a.rubroId,
    costoTotal: a.costoTotal,
    aplicador: a.aplicador,
    responsableTecnico: a.responsableTecnico,
    areaTratadaM2: a.areaTratadaM2,
    carenciaHasta: a.carenciaHasta,
    observaciones: a.observaciones,
    estado: a.estado,
    fechaDeAnulacion: a.fechaDeAnulacion,
    motivoDeAnulacion: a.motivoDeAnulacion,
  };
}

function aDto({ aplicacion, ...nombres }: FilaDeAplicacion, renglones: FilaDeRenglon[]): AplicacionDto {
  return { ...datosDeAplicacionDe(aplicacion), ...nombres, renglones: renglones.map(renglonADto), avisos: [] };
}

export class ConsultasDeAplicacionesDrizzle implements ConsultasDeAplicaciones {
  async listar(filtros: FiltrosDeAplicaciones): Promise<AplicacionDto[]> {
    const filas = await this.consultaBase()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(aplicaciones.fecha), desc(aplicaciones.anio), desc(aplicaciones.numero))
      .limit(500);
    return this.conRenglones(filas);
  }

  async obtener(aplicacionId: string): Promise<AplicacionDto> {
    const filas = await this.consultaBase().where(eq(aplicaciones.id, aplicacionId));
    const [dto] = await this.conRenglones(filas);
    if (!dto) throw new RecursoNoEncontrado('La aplicación');
    return dto;
  }

  private async conRenglones(filas: FilaDeAplicacion[]): Promise<AplicacionDto[]> {
    if (filas.length === 0) return [];
    const detalle = await transaccionEnCurso()
      .select({ renglon: renglonesDeAplicacion, articuloCodigo: articulos.codigo, articuloNombre: articulos.nombre })
      .from(renglonesDeAplicacion)
      .innerJoin(articulos, eq(renglonesDeAplicacion.articuloId, articulos.id))
      .where(
        inArray(
          renglonesDeAplicacion.aplicacionId,
          filas.map((fila) => fila.aplicacion.id),
        ),
      )
      .orderBy(asc(articulos.nombre), asc(renglonesDeAplicacion.id));
    return filas.map((fila) =>
      aDto(
        fila,
        detalle.filter((d) => d.renglon.aplicacionId === fila.aplicacion.id),
      ),
    );
  }

  private consultaBase() {
    return transaccionEnCurso()
      .select(COLUMNAS)
      .from(aplicaciones)
      .innerJoin(ciclos, eq(aplicaciones.cicloId, ciclos.id))
      .innerJoin(bodegas, eq(aplicaciones.bodegaId, bodegas.id))
      .innerJoin(rubros, eq(aplicaciones.rubroId, rubros.id))
      .leftJoin(parcelas, eq(aplicaciones.parcelaId, parcelas.id));
  }
}
