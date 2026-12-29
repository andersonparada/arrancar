import { and, asc, eq, gt, or, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionDeConteo,
  CierreDeConteo,
  ConteoDeLinea,
  ConteoGuardado,
  ExistenciaDeLaBodega,
  LineaDeConteoGuardada,
  RepositorioDeConteos,
} from '../../aplicacion/puertos/repositorio-de-conteos.js';
import { aDiezmilesimas, deDiezmilesimas } from '../../dominio/decimales.js';
import { ajustes } from './ajustes.tablas.js';
import { articulos } from './articulos.tablas.js';
import { claveDelCandadoDeLaBodega } from './candado-de-la-bodega.js';
import { categorias } from './categorias.tablas.js';
import { conteos } from './conteos.tablas.js';
import { cerrarLineas } from './cierre-de-lineas-de-conteo.js';
import { existenciaDeLasLineasDeConteo } from './existencia-de-lineas-de-conteo.js';
import { enTandas } from './en-tandas.js';
import { existencias, SIN_LOTE } from './existencias.tablas.js';
import { lineasDeConteo } from './lineas-de-conteo.tablas.js';
import { movimientos } from './movimientos.tablas.js';

type FilaDeLinea = typeof lineasDeConteo.$inferSelect;

function aLinea(fila: FilaDeLinea): LineaDeConteoGuardada {
  return {
    articuloId: fila.articuloId,
    loteId: fila.loteId,
    existenciaTeorica: aDiezmilesimas(fila.existenciaTeorica),
    existenciaAlCerrar: fila.existenciaAlCerrar === null ? null : aDiezmilesimas(fila.existenciaAlCerrar),
    contado: fila.contado === null ? null : aDiezmilesimas(fila.contado),
    leidoPorCodigo: fila.leidoPorCodigo,
    observacion: fila.observacion,
  };
}

function filaDeLinea(conteoId: string, linea: LineaDeConteoGuardada) {
  return {
    empresaId: deLaTransaccion.empresa(),
    conteoId,
    articuloId: linea.articuloId,
    loteId: linea.loteId,
    loteClave: linea.loteId ?? SIN_LOTE,
    existenciaTeorica: deDiezmilesimas(linea.existenciaTeorica),
    leidoPorCodigo: false,
  };
}

/**
 * Los conteos y sus líneas. La tabla `conteos` tiene seguridad por empresa y por bodega (RLS): `buscar` no encuentra
 * los de una bodega que el usuario no ve, y las líneas se leen siempre después de encontrar su conteo.
 */
export class RepositorioDeConteosDrizzle implements RepositorioDeConteos {
  async bloquearLaBodega(bodegaId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(${claveDelCandadoDeLaBodega(bodegaId)})`);
  }

  async hayConteoEnCurso(bodegaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conteos.id })
      .from(conteos)
      .where(and(eq(conteos.bodegaId, bodegaId), eq(conteos.estado, 'en_curso')))
      .limit(1);
    return fila !== undefined;
  }

  async hayPerdidasPorAprobar(bodegaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: ajustes.id })
      .from(ajustes)
      .where(and(eq(ajustes.bodegaId, bodegaId), eq(ajustes.origen, 'produccion'), eq(ajustes.estado, 'por_aprobar')))
      .limit(1);
    return fila !== undefined;
  }

  async existenciasDeLaBodega(bodegaId: string, categoriaId: string | null): Promise<ExistenciaDeLaBodega[]> {
    const condiciones = [eq(existencias.bodegaId, bodegaId), gt(existencias.cantidad, '0')];
    if (categoriaId) condiciones.push(eq(articulos.categoriaId, categoriaId));
    const filas = await transaccionEnCurso()
      .select({ articuloId: existencias.articuloId, loteId: existencias.loteId, cantidad: existencias.cantidad })
      .from(existencias)
      .innerJoin(articulos, eq(articulos.id, existencias.articuloId))
      .where(and(...condiciones));
    return filas.map((fila) => ({ ...fila, cantidad: aDiezmilesimas(fila.cantidad) }));
  }

  async hayMovimientosDespuesDe(bodegaId: string, fecha: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: movimientos.id })
      .from(movimientos)
      .where(and(eq(movimientos.bodegaId, bodegaId), eq(movimientos.vigente, true), gt(movimientos.fecha, fecha)))
      .limit(1);
    return fila !== undefined;
  }

  existenciaDeLasLineas(conteoId: string, hasta: Date): Promise<ExistenciaDeLaBodega[]> {
    return existenciaDeLasLineasDeConteo(conteoId, hasta);
  }

  async agregar(conteo: ConteoGuardado, lineas: readonly LineaDeConteoGuardada[]): Promise<void> {
    const { creadoPor: _creadoPor, congeladoEn: _congeladoEn, ...cabecera } = conteo;
    // Se congela con la hora de la base, tomada con la bodega ya bajo el candado exclusivo.
    await transaccionEnCurso()
      .insert(conteos)
      .values({ ...cabecera, congeladoEn: sql`clock_timestamp()`, empresaId: deLaTransaccion.empresa() });
    for (const tanda of enTandas(lineas)) {
      await transaccionEnCurso()
        .insert(lineasDeConteo)
        .values(tanda.map((linea) => filaDeLinea(conteo.id, linea)));
    }
  }

  async buscar(id: string, bloqueo?: 'compartido' | 'exclusivo'): Promise<ConteoGuardado | null> {
    const consulta = transaccionEnCurso().select().from(conteos).where(eq(conteos.id, id));
    const filas = await (bloqueo ? consulta.for(bloqueo === 'compartido' ? 'share' : 'update') : consulta);
    return filas[0] ?? null;
  }

  async lineas(conteoId: string): Promise<LineaDeConteoGuardada[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeConteo)
      .where(eq(lineasDeConteo.conteoId, conteoId))
      .orderBy(asc(lineasDeConteo.articuloId), asc(lineasDeConteo.loteClave));
    return filas.map(aLinea);
  }

  async existeLaCategoria(categoriaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: categorias.id })
      .from(categorias)
      .where(eq(categorias.id, categoriaId));
    return fila !== undefined;
  }

  async categoriaDelArticulo(articuloId: string): Promise<{ categoriaId: string | null } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ categoriaId: articulos.categoriaId })
      .from(articulos)
      .where(eq(articulos.id, articuloId));
    return fila ?? null;
  }

  async articuloPorCodigo(codigo: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: articulos.id })
      .from(articulos)
      .where(or(sql`upper(${articulos.codigo}) = upper(${codigo})`, eq(articulos.codigoDeBarras, codigo)))
      .limit(1);
    return fila?.id ?? null;
  }

  async contar(conteoId: string, conteo: ConteoDeLinea): Promise<void> {
    const { contado, contadoEn, contadoPor, leidoPorCodigo, observacion } = conteo;
    const datos = { contado: deDiezmilesimas(contado), contadoEn, contadoPor, leidoPorCodigo, observacion };
    await transaccionEnCurso()
      .insert(lineasDeConteo)
      .values({
        empresaId: deLaTransaccion.empresa(),
        conteoId,
        articuloId: conteo.articuloId,
        loteId: conteo.loteId,
        loteClave: conteo.loteId ?? SIN_LOTE,
        existenciaTeorica: '0',
        ...datos,
      })
      .onConflictDoUpdate({
        target: [
          lineasDeConteo.empresaId,
          lineasDeConteo.conteoId,
          lineasDeConteo.articuloId,
          lineasDeConteo.loteClave,
        ],
        set: { ...datos, actualizadoEn: new Date() },
      });
  }

  async cerrar(conteoId: string, cierre: CierreDeConteo): Promise<void> {
    await transaccionEnCurso()
      .update(conteos)
      .set({
        estado: 'cerrado',
        cerradoEn: cierre.ahora,
        cerradoPor: cierre.usuarioId,
        participantes: cierre.participantes,
      })
      .where(eq(conteos.id, conteoId));
    await cerrarLineas(conteoId, cierre);
  }

  async anular(conteoId: string, { usuarioId, ahora, motivo }: AnulacionDeConteo): Promise<void> {
    await transaccionEnCurso()
      .update(conteos)
      .set({ estado: 'anulado', anuladoEn: ahora, anuladoPor: usuarioId, motivoDeAnulacion: motivo })
      .where(eq(conteos.id, conteoId));
  }
}
