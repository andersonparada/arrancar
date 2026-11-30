import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConteoDeInventarioDto,
  InventarioDto,
  InventarioResumenDto,
  LineaDeInventarioDto,
  SobranteDeInventarioDto,
} from '../../aplicacion/dto/inventario.dto.js';
import type {
  ConsultasInventarios,
  LineaConEstadoDelInventario,
} from '../../aplicacion/puertos/consultas-inventarios.js';
import type { EstadoDeInventario } from '../../dominio/inventario.js';
import { proponerAcciones, type LineaParaProponer } from '../../dominio/propuestas-de-inventario.js';
import { inventarioLineas } from './inventario-lineas.tablas.js';
import { inventarioSobrantes } from './inventario-sobrantes.tablas.js';
import { inventarios } from './inventarios.tablas.js';
import { lineaConEstado, lineasConActivo } from './lineas-de-inventario.consulta.drizzle.js';
import { nombresDeUbicaciones, type NombresDeUbicaciones } from './nombres-de-ubicaciones.js';
import { UbicacionesEnEmpresas } from './ubicaciones-en-empresas.drizzle.js';

/** Cuántos inventarios trae la lista: los más recientes. */
const LIMITE_DE_LA_LISTA = 200;

const SIN_CONTAR: ConteoDeInventarioDto = {
  esperados: 0,
  pendientes: 0,
  encontrados: 0,
  noEncontrados: 0,
  enOtraUbicacion: 0,
  sobrantes: 0,
};

type FilaDeInventario = typeof inventarios.$inferSelect;
type FilaDeLinea = Awaited<ReturnType<typeof lineasConActivo>>[number];

function aLineaDto(fila: FilaDeLinea, nombres: NombresDeUbicaciones): LineaDeInventarioDto {
  return {
    activoId: fila.activoId,
    codigo: fila.codigo,
    descripcion: fila.descripcion,
    resultado: fila.resultado,
    localidadEncontradaId: fila.localidadEncontradaId,
    localidadEncontradaNombre: nombres.localidad(fila.localidadEncontradaId),
    estadoFisico: fila.estadoFisico,
    observacion: fila.observacion,
    contadoEn: fila.contadoEn?.toISOString() ?? null,
    leidoPorQr: fila.leidoPorQr,
    cantidadEsperada: fila.cantidadEsperada,
    cantidadEncontrada: fila.cantidadEncontrada,
  };
}

function aResumen(
  fila: FilaDeInventario,
  extras: { nombres: NombresDeUbicaciones; conteo: ConteoDeInventarioDto },
): InventarioResumenDto {
  return {
    id: fila.id,
    numero: fila.numero,
    anioDeNumero: fila.anioDeNumero,
    localidadId: fila.localidadId,
    localidadNombre: extras.nombres.localidad(fila.localidadId),
    fechaDeInicio: fila.fechaDeInicio,
    estado: fila.estado,
    participantes: fila.participantes,
    observaciones: fila.observaciones,
    cerradoEn: fila.cerradoEn?.toISOString() ?? null,
    anuladoEn: fila.anuladoEn?.toISOString() ?? null,
    motivoDeAnulacion: fila.motivoDeAnulacion,
    conteo: extras.conteo,
  };
}

/** Lecturas de los inventarios físicos; los nombres de las localidades salen de las funciones de Empresas (AF-P22 b). */
export class ConsultasInventariosDrizzle implements ConsultasInventarios {
  private readonly ubicaciones = new UbicacionesEnEmpresas();

  async listar(filtro: { estado?: EstadoDeInventario }): Promise<InventarioResumenDto[]> {
    const consulta = transaccionEnCurso().select().from(inventarios);
    const filas = await (filtro.estado ? consulta.where(eq(inventarios.estado, filtro.estado)) : consulta)
      .orderBy(desc(inventarios.anioDeNumero), desc(inventarios.numero))
      .limit(LIMITE_DE_LA_LISTA);
    const nombres = await nombresDeUbicaciones(
      this.ubicaciones,
      filas.map((fila) => ({ localidadId: fila.localidadId, departamentoId: null })),
    );
    const conteos = await this.conteos(filas.map((fila) => fila.id));
    return filas.map((fila) => aResumen(fila, { nombres, conteo: conteos.get(fila.id) ?? SIN_CONTAR }));
  }

  async obtener(id: string): Promise<InventarioDto> {
    const [fila] = await transaccionEnCurso().select().from(inventarios).where(eq(inventarios.id, id));
    if (!fila) throw new RecursoNoEncontrado('El inventario');
    const filas = await lineasConActivo(id);
    const nombres = await nombresDeUbicaciones(this.ubicaciones, [
      { localidadId: fila.localidadId, departamentoId: null },
      ...filas.map((linea) => ({ localidadId: linea.localidadEncontradaId, departamentoId: null })),
    ]);
    return {
      ...aResumen(fila, { nombres, conteo: (await this.conteos([id])).get(id) ?? SIN_CONTAR }),
      lineas: filas.map((linea) => aLineaDto(linea, nombres)),
      sobrantes: await this.sobrantes(id),
      propuestas: fila.estado === 'cerrado' ? proponerAcciones(filas) : [],
    };
  }

  async lineaContada(inventarioId: string, activoId: string): Promise<LineaDeInventarioDto> {
    const [fila] = await lineasConActivo(inventarioId, activoId);
    if (!fila) throw new RecursoNoEncontrado('El activo del inventario');
    const nombres = await nombresDeUbicaciones(this.ubicaciones, [
      { localidadId: fila.localidadEncontradaId, departamentoId: null },
    ]);
    return aLineaDto(fila, nombres);
  }

  async sobrante(id: string): Promise<SobranteDeInventarioDto> {
    const [fila] = await transaccionEnCurso().select().from(inventarioSobrantes).where(eq(inventarioSobrantes.id, id));
    if (!fila) throw new RecursoNoEncontrado('El sobrante');
    return aSobrante(fila);
  }

  async conteo(inventarioId: string): Promise<ConteoDeInventarioDto> {
    return (await this.conteos([inventarioId])).get(inventarioId) ?? SIN_CONTAR;
  }

  async lineasParaProponer(inventarioId: string): Promise<LineaParaProponer[]> {
    return lineasConActivo(inventarioId);
  }

  lineaParaProponer(inventarioId: string, activoId: string): Promise<LineaConEstadoDelInventario | null> {
    return lineaConEstado(inventarioId, activoId);
  }

  private async sobrantes(inventarioId: string): Promise<SobranteDeInventarioDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(inventarioSobrantes)
      .where(eq(inventarioSobrantes.inventarioId, inventarioId))
      .orderBy(asc(inventarioSobrantes.creadoEn));
    return filas.map(aSobrante);
  }

  /** El conteo de cada inventario con un solo recorrido de las líneas y otro de los sobrantes. */
  private async conteos(ids: readonly string[]): Promise<Map<string, ConteoDeInventarioDto>> {
    if (ids.length === 0) return new Map();
    const transaccion = transaccionEnCurso();
    const porResultado = await transaccion
      .select({
        inventarioId: inventarioLineas.inventarioId,
        resultado: inventarioLineas.resultado,
        cantidad: sql<number>`count(*)::int`,
      })
      .from(inventarioLineas)
      .where(inArray(inventarioLineas.inventarioId, [...ids]))
      .groupBy(inventarioLineas.inventarioId, inventarioLineas.resultado);
    const sobrantes = await transaccion
      .select({ inventarioId: inventarioSobrantes.inventarioId, cantidad: sql<number>`count(*)::int` })
      .from(inventarioSobrantes)
      .where(inArray(inventarioSobrantes.inventarioId, [...ids]))
      .groupBy(inventarioSobrantes.inventarioId);
    const conteos = new Map(ids.map((id) => [id, { ...SIN_CONTAR }]));
    for (const { inventarioId, resultado, cantidad } of porResultado)
      sumar(conteos.get(inventarioId)!, resultado, cantidad);
    for (const { inventarioId, cantidad } of sobrantes) conteos.get(inventarioId)!.sobrantes = cantidad;
    return conteos;
  }
}

function aSobrante(fila: typeof inventarioSobrantes.$inferSelect): SobranteDeInventarioDto {
  const { id, descripcion, codigoLeido, regularizadoConActivoId } = fila;
  return { id, descripcion, codigoLeido, regularizadoConActivoId };
}

const CLAVE_DEL_CONTEO = {
  pendiente: 'pendientes',
  encontrado: 'encontrados',
  no_encontrado: 'noEncontrados',
  en_otra_ubicacion: 'enOtraUbicacion',
} as const;

function sumar(conteo: ConteoDeInventarioDto, resultado: keyof typeof CLAVE_DEL_CONTEO, cantidad: number): void {
  conteo[CLAVE_DEL_CONTEO[resultado]] += cantidad;
  conteo.esperados += cantidad;
}
