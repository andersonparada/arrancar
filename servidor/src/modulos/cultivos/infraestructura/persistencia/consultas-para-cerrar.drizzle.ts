import { and, count, eq, inArray, isNotNull, max, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasParaCerrar,
  RenglonDeCosechaParaCerrar,
  TotalesDelCiclo,
} from '../../aplicacion/puertos/cierres.js';
import { cantidadEnDiezmilesimas } from '../../dominio/renta-en-especie.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
import { costosDelCiclo, ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';
import { cosechas } from './cosechas.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { labores } from './labores.tablas.js';
import { fechaDelUltimoMovimiento, movimientosDespuesDe } from './movimientos-posteriores.drizzle.js';
import { perdidas } from './perdidas.tablas.js';
import { productosDeCultivo } from './productos-de-cultivo.tablas.js';

const centavos = sql`round(${costosDelCiclo.monto} * 100)`;
const deOrigen = (...origenes: string[]) =>
  sql`${costosDelCiclo.origen} in (${sql.join(
    origenes.map((o) => sql`${o}`),
    sql`, `,
  )})`;

type FilaDeRenglon = {
  cosecha_id: string;
  documento_de_inventario_id: string;
  fecha: string;
  renglon_id: string;
  movimiento_id: string;
  articulo_id: string;
  articulo_nombre: string;
  cantidad: string;
  papel: RenglonDeCosechaParaCerrar['papel'];
  valor_centavos: string | null;
  costos_de_venta_pct: string | null;
  costo_centavos: string;
};

/** Las pérdidas vigentes cubren todo el área sembrada: la pérdida es total. */
const cubreElAreaDelCiclo = (afectada: number, sembrada: number): boolean => afectada > 0 && afectada >= sembrada;

/** Lo que el cierre lee del ciclo; lo de las cosechas, con una función `security definer` (sin el alcance de bodegas). */
export class ConsultasParaCerrarDrizzle implements ConsultasParaCerrar {
  async totales(cicloId: string): Promise<TotalesDelCiclo> {
    const cargos = sql.join(
      ORIGENES_DE_CARGO.map((origen) => sql`${origen}`),
      sql`, `,
    );
    const [fila] = await transaccionEnCurso()
      .select({
        costoReal: sql<string>`coalesce(sum(${centavos}) filter (where ${costosDelCiclo.origen} in (${cargos})), 0)`,
        provisional: sql<string>`coalesce(-sum(${centavos}) filter (where ${deOrigen('cosecha')}), 0)`,
        perdidas: sql<string>`coalesce(-sum(${centavos}) filter (where ${deOrigen('perdida')}), 0)`,
        saldo: sql<string>`coalesce(sum(${centavos}), 0)`,
        traslado: sql<string>`coalesce(-sum(${centavos}) filter (where ${deOrigen('traslado_a_activo')}), 0)`,
      })
      .from(costosDelCiclo)
      .where(eq(costosDelCiclo.cicloId, cicloId));
    return {
      costoRealCentavos: Number(fila?.costoReal),
      costoProvisionalCentavos: Number(fila?.provisional),
      perdidasCentavos: Number(fila?.perdidas),
      saldoCentavos: Number(fila?.saldo),
      trasladoAActivoCentavos: Number(fila?.traslado),
    };
  }

  async renglones(cicloId: string): Promise<RenglonDeCosechaParaCerrar[]> {
    const resultado = await transaccionEnCurso().execute(
      sql`select * from cultivos.renglones_para_cierre(${cicloId}::uuid)`,
    );
    return (resultado.rows as FilaDeRenglon[]).map((fila) => ({
      renglonId: fila.renglon_id,
      cosechaId: fila.cosecha_id,
      documentoDeInventarioId: fila.documento_de_inventario_id,
      movimientoId: fila.movimiento_id,
      articuloId: fila.articulo_id,
      articuloNombre: fila.articulo_nombre,
      cantidadEnDiezmilesimas: Number(cantidadEnDiezmilesimas(fila.cantidad)),
      fecha: String(fila.fecha).slice(0, 10),
      papel: fila.papel,
      valorDeReferenciaCentavos: fila.valor_centavos === null ? null : Number(fila.valor_centavos),
      costosDeVentaCentesimas:
        fila.costos_de_venta_pct === null ? null : Math.round(Number(fila.costos_de_venta_pct) * 100),
      costoProvisionalCentavos: Number(fila.costo_centavos),
    }));
  }

  async perdidas(cicloId: string): Promise<{ ultimaFecha: string | null; hayPerdidaTotal: boolean }> {
    const [fila] = await transaccionEnCurso()
      .select({
        ultima: max(perdidas.fecha),
        afectada: sql<string | null>`sum(${perdidas.superficieAfectadaM2})`,
      })
      .from(perdidas)
      .where(and(eq(perdidas.cicloId, cicloId), eq(perdidas.estado, 'vigente')));
    const cubre = cubreElAreaDelCiclo(Number(fila?.afectada ?? 0), await this.areaSembrada(cicloId));
    return { ultimaFecha: fila?.ultima ?? null, hayPerdidaTotal: cubre };
  }

  /** Los m² sembrados del ciclo; cero si no tiene parcelas. */
  private async areaSembrada(cicloId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ sembrada: sql<string | null>`sum(${parcelasDeCiclos.areaSembradaM2})` })
      .from(parcelasDeCiclos)
      .where(eq(parcelasDeCiclos.cicloId, cicloId));
    return Number(fila?.sembrada ?? 0);
  }

  async ultimoMovimiento(cicloId: string): Promise<string | null> {
    const bd = transaccionEnCurso();
    const [deLabores] = await bd
      .select({ fecha: max(labores.fecha) })
      .from(labores)
      .where(and(eq(labores.cicloId, cicloId), eq(labores.estado, 'vigente')));
    const [deAplicaciones] = await bd
      .select({ fecha: max(aplicaciones.fecha) })
      .from(aplicaciones)
      .where(and(eq(aplicaciones.cicloId, cicloId), eq(aplicaciones.estado, 'vigente')));
    const delAuxiliar = await fechaDelUltimoMovimiento(cicloId);
    const fechas = [deLabores?.fecha, deAplicaciones?.fecha, delAuxiliar].filter((fecha): fecha is string => !!fecha);
    return fechas.length === 0 ? null : fechas.reduce((mayor, fecha) => (fecha > mayor ? fecha : mayor));
  }

  async montoLiquidado(cierreId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ monto: sql<string>`coalesce(sum(${centavos}), 0)` })
      .from(costosDelCiclo)
      .where(
        and(
          eq(costosDelCiclo.origen, 'liquidacion'),
          eq(costosDelCiclo.origenId, cierreId),
          eq(costosDelCiclo.esReversa, false),
        ),
      );
    return Number(fila?.monto);
  }

  async campanasDeLaPlantacion(plantacionId: string, soloAbiertas: boolean): Promise<number> {
    const estados = soloAbiertas ? inArray(ciclos.estado, ['planificado', 'en_curso']) : ne(ciclos.estado, 'anulado');
    const [fila] = await transaccionEnCurso()
      .select({ cuantas: count() })
      .from(ciclos)
      .where(and(eq(ciclos.plantacionId, plantacionId), eq(ciclos.clase, 'campana'), estados));
    return fila?.cuantas ?? 0;
  }

  async mesesDeFormacionDelCultivo(cultivoId: string): Promise<number | null> {
    const [fila] = await transaccionEnCurso()
      .select({ meses: cultivos.mesesDeFormacion })
      .from(cultivos)
      .where(eq(cultivos.id, cultivoId));
    return fila?.meses ?? null;
  }

  async cosechasRecibidasTrasElCierre(cicloId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ cuantas: count() })
      .from(cosechas)
      .where(and(eq(cosechas.cicloId, cicloId), eq(cosechas.estado, 'vigente'), eq(cosechas.recibidaTrasCierre, true)));
    return fila?.cuantas ?? 0;
  }

  async subproductosDelCultivo(cultivoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ nombre: articulos.nombre })
      .from(productosDeCultivo)
      .innerJoin(articulos, eq(productosDeCultivo.articuloId, articulos.id))
      .where(and(eq(productosDeCultivo.cultivoId, cultivoId), eq(productosDeCultivo.papel, 'subproducto')))
      .orderBy(articulos.nombre);
    return filas.map(({ nombre }) => nombre);
  }

  movimientosDespuesDe(cicloId: string, fecha: string) {
    return movimientosDespuesDe(cicloId, fecha);
  }

  async unidadesDeArticulos(articuloIds: readonly string[]): Promise<Record<string, string>> {
    if (articuloIds.length === 0) return {};
    const filas = await transaccionEnCurso()
      .select({ id: articulos.id, unidad: unidades.nombre })
      .from(articulos)
      .innerJoin(unidades, eq(articulos.unidadBaseId, unidades.id))
      .where(inArray(articulos.id, [...articuloIds]));
    return Object.fromEntries(filas.map(({ id, unidad }) => [id, unidad]));
  }

  async preciosDelCatalogo(cultivoId: string) {
    const filas = await transaccionEnCurso()
      .select({ articuloId: productosDeCultivo.articuloId, precio: productosDeCultivo.precioDeReferencia })
      .from(productosDeCultivo)
      .where(and(eq(productosDeCultivo.cultivoId, cultivoId), isNotNull(productosDeCultivo.precioDeReferencia)));
    return filas.flatMap(({ articuloId, precio }) =>
      precio === null ? [] : [{ articuloId, precioDeReferencia: precio }],
    );
  }
}
