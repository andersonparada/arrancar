import { and, asc, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConteoDto,
  FiltrosDeConteos,
  LineaDeConteoDto,
  ResumenDeConteo,
} from '../../aplicacion/dto/conteo.dto.js';
import type { ConsultasDeConteos } from '../../aplicacion/puertos/entorno-de-conteos.js';
import { aDiezmilesimas, deDiezmilesimas } from '../../dominio/decimales.js';
import { ajustes } from './ajustes.tablas.js';
import { articulos } from './articulos.tablas.js';
import { bodegas } from './bodegas.tablas.js';
import { categorias } from './categorias.tablas.js';
import { conteos } from './conteos.tablas.js';
import { SIN_LOTE } from './existencias.tablas.js';
import { lineasDeConteo } from './lineas-de-conteo.tablas.js';
import { lotes } from './lotes.tablas.js';
import { unidades } from './unidades.tablas.js';

const LIMITE_DE_LISTA = 500;

function condiciones(filtros: FiltrosDeConteos): SQL[] {
  const lista: SQL[] = [];
  if (filtros.estado) lista.push(eq(conteos.estado, filtros.estado));
  if (filtros.bodegaId) lista.push(eq(conteos.bodegaId, filtros.bodegaId));
  if (filtros.desde) lista.push(gte(conteos.fecha, filtros.desde));
  if (filtros.hasta) lista.push(lte(conteos.fecha, filtros.hasta));
  return lista;
}

const cabeceras = () =>
  transaccionEnCurso()
    .select({
      conteo: conteos,
      bodegaNombre: bodegas.nombre,
      categoriaNombre: categorias.nombre,
      ajusteId: ajustes.id,
      ajusteNumero: ajustes.numero,
    })
    .from(conteos)
    .innerJoin(bodegas, eq(bodegas.id, conteos.bodegaId))
    .leftJoin(categorias, eq(categorias.id, conteos.categoriaId))
    .leftJoin(ajustes, eq(ajustes.conteoId, conteos.id));

type Cabecera = Awaited<ReturnType<typeof cabeceras>>[number];

const lineasQuery = () =>
  transaccionEnCurso()
    .select({
      linea: lineasDeConteo,
      articuloCodigo: articulos.codigo,
      articuloCodigoDeBarras: articulos.codigoDeBarras,
      articuloNombre: articulos.nombre,
      unidadBaseNombre: unidades.nombre,
      loteCodigo: lotes.codigo,
    })
    .from(lineasDeConteo)
    .innerJoin(articulos, eq(articulos.id, lineasDeConteo.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .leftJoin(lotes, eq(lotes.id, lineasDeConteo.loteId));

type FilaDeLinea = Awaited<ReturnType<typeof lineasQuery>>[number];

/** Contado menos lo que había (al cerrar, o la teórica mientras está en curso); nulo si nadie ha contado. */
function diferenciaDe(linea: FilaDeLinea['linea']): string | null {
  if (linea.contado === null) return null;
  const esperado = aDiezmilesimas(linea.existenciaAlCerrar ?? linea.existenciaTeorica);
  return deDiezmilesimas(aDiezmilesimas(linea.contado) - esperado);
}

function aLineaDto({ linea, ...nombres }: FilaDeLinea): LineaDeConteoDto {
  return {
    articuloId: linea.articuloId,
    ...nombres,
    loteId: linea.loteId,
    existenciaTeorica: linea.existenciaTeorica,
    existenciaAlCerrar: linea.existenciaAlCerrar,
    contado: linea.contado,
    diferencia: diferenciaDe(linea),
    leidoPorCodigo: linea.leidoPorCodigo,
    observacion: linea.observacion,
  };
}

const SIN_RESUMEN: ResumenDeConteo = { esperados: 0, contados: 0, pendientes: 0, conDiferencia: 0 };

const aResumen = (fila: Record<string, string>): ResumenDeConteo => ({
  esperados: Number(fila.esperados),
  contados: Number(fila.contados),
  pendientes: Number(fila.pendientes),
  conDiferencia: Number(fila.con_diferencia),
});

/** El resumen de cada conteo pedido, en una sola consulta. */
async function resumenes(conteoIds: readonly string[]): Promise<Map<string, ResumenDeConteo>> {
  const ids = sql.join(
    conteoIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<Record<string, string>>(sql`
    select conteo_id::text as conteo_id,
           count(*)::text as esperados,
           count(contado)::text as contados,
           (count(*) - count(contado))::text as pendientes,
           count(*) filter (where contado is not null
                              and contado <> coalesce(existencia_al_cerrar, existencia_teorica))::text as con_diferencia
      from inventarios.lineas_de_conteo
     where conteo_id in (${ids})
     group by conteo_id`);
  return new Map(rows.map((fila) => [fila.conteo_id!, aResumen(fila)]));
}

function aConteoDto(fila: Cabecera, resumen: ResumenDeConteo, lineas: LineaDeConteoDto[]): ConteoDto {
  const { conteo } = fila;
  return {
    id: conteo.id,
    numero: conteo.numero,
    fecha: conteo.fecha,
    bodegaId: conteo.bodegaId,
    bodegaNombre: fila.bodegaNombre,
    categoriaId: conteo.categoriaId,
    categoriaNombre: fila.categoriaNombre,
    congeladoEn: conteo.congeladoEn.toISOString(),
    bloqueaLaBodega: conteo.bloqueaLaBodega,
    estado: conteo.estado,
    participantes: conteo.participantes,
    observaciones: conteo.observaciones,
    cerradoEn: conteo.cerradoEn?.toISOString() ?? null,
    motivoDeAnulacion: conteo.motivoDeAnulacion,
    ajusteId: fila.ajusteId,
    ajusteNumero: fila.ajusteNumero,
    resumen,
    lineas,
  };
}

/** Los conteos con su resumen y sus líneas; la seguridad por bodega limita lo que cada usuario ve. */
export class ConsultasDeConteosDrizzle implements ConsultasDeConteos {
  async listar(filtros: FiltrosDeConteos): Promise<ConteoDto[]> {
    const filas = await cabeceras()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(conteos.fecha), desc(conteos.numero))
      .limit(LIMITE_DE_LISTA);
    if (filas.length === 0) return [];
    const porConteo = await resumenes(filas.map((fila) => fila.conteo.id));
    return filas.map((fila) => aConteoDto(fila, porConteo.get(fila.conteo.id) ?? SIN_RESUMEN, []));
  }

  async obtener(id: string): Promise<ConteoDto> {
    const [fila] = await cabeceras().where(eq(conteos.id, id));
    if (!fila) throw new RecursoNoEncontrado('El conteo');
    const lineas = await lineasQuery()
      .where(eq(lineasDeConteo.conteoId, id))
      .orderBy(asc(articulos.codigo), asc(lotes.codigo));
    const resumen = (await resumenes([id])).get(id) ?? SIN_RESUMEN;
    return aConteoDto(fila, resumen, lineas.map(aLineaDto));
  }

  async linea(conteoId: string, referencia: { articuloId: string; loteId: string | null }): Promise<LineaDeConteoDto> {
    const [fila] = await lineasQuery().where(
      and(
        eq(lineasDeConteo.conteoId, conteoId),
        eq(lineasDeConteo.articuloId, referencia.articuloId),
        eq(lineasDeConteo.loteClave, referencia.loteId ?? SIN_LOTE),
      ),
    );
    if (!fila) throw new RecursoNoEncontrado('La línea del conteo');
    return aLineaDto(fila);
  }

  async resumen(conteoId: string): Promise<ResumenDeConteo> {
    return (await resumenes([conteoId])).get(conteoId) ?? SIN_RESUMEN;
  }
}
