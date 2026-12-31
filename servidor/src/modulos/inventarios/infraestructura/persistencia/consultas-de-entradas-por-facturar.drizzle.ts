import { and, eq, inArray, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { combustibles } from '../../../libro-de-compras/infraestructura/persistencia/combustibles.tablas.js';
import { ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { DocumentoDto } from '../../aplicacion/dto/documento.dto.js';
import type {
  EntradaPorFacturarDto,
  FiltrosDeEntradasPorFacturar,
  OpcionesParaAnotar,
  PendientePorFacturarDto,
  RenglonSinPrecioDto,
} from '../../aplicacion/dto/entrada-por-facturar.dto.js';
import type { ConsultasDeEntradasPorFacturar } from '../../aplicacion/puertos/entradas-por-facturar.js';
import { porFacturarDe, type SaldoDeEntrada } from '../../dominio/devolucion-por-facturar.js';
import { aCentavosEnteros, deCentavosEnteros, deDiezmilesimas } from '../../dominio/decimales.js';
import { situacionDe } from '../../dominio/entrada-por-facturar.js';
import { articulos } from './articulos.tablas.js';
import { ConsultasDeDocumentosDrizzle } from './consultas-de-documentos.drizzle.js';
import { documentos } from './documentos.tablas.js';
import { cierresDe } from './ligas-de-la-entrada.consulta.js';
import { FotosDeValesDrizzle } from './fotos-de-vales.drizzle.js';
import { senalesDe } from './senales-de-la-entrada.consulta.js';
import { entradasPorFacturar, renglonesSinPrecio } from './por-facturar.tablas.js';
import { RenglonesPorFacturarDrizzle } from './renglones-por-facturar.drizzle.js';
import { unidades } from './unidades.tablas.js';

interface Propios {
  proveedorNombre: string;
  numeroDeVale: string | null;
  tieneFoto: boolean;
  proveedorId: string;
  archivoDelValeId: string | null;
  anotadaEl: string;
}

async function propiosDe(ids: string[]): Promise<Map<string, Propios>> {
  const filas = await transaccionEnCurso()
    .select({
      id: documentos.id,
      proveedorId: proveedores.id,
      proveedorNombre: terceros.nombreMostrar,
      numeroDeVale: documentos.numeroDeVale,
      tieneFoto: sql<boolean>`${documentos.archivoDelValeId} is not null`,
      archivoDelValeId: documentos.archivoDelValeId,
      anotadaEl: sql<string>`(${documentos.creadoEn} at time zone ${ZONA_HORARIA_POR_OMISION})::date::text`,
    })
    .from(documentos)
    .innerJoin(proveedores, eq(proveedores.id, documentos.proveedorId))
    .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
    .where(inArray(documentos.id, ids));
  return new Map(filas.map(({ id, ...propios }) => [id, propios]));
}

const anotados = (documentoId: string) =>
  transaccionEnCurso()
    .select({
      orden: renglonesSinPrecio.orden,
      articuloId: renglonesSinPrecio.articuloId,
      articuloCodigo: articulos.codigo,
      articuloNombre: articulos.nombre,
      cantidad: renglonesSinPrecio.cantidad,
      unidadBaseNombre: unidades.nombre,
      montoEscrito: renglonesSinPrecio.montoEscrito,
      precioConIva: renglonesSinPrecio.precioConIva,
      combustibleId: renglonesSinPrecio.combustibleId,
      galones: renglonesSinPrecio.galones,
    })
    .from(renglonesSinPrecio)
    .innerJoin(articulos, eq(articulos.id, renglonesSinPrecio.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .where(eq(renglonesSinPrecio.documentoId, documentoId))
    .orderBy(renglonesSinPrecio.orden);

const estimacionesDe = (movimientoIds: string[]) =>
  transaccionEnCurso()
    .select({
      movimientoId: entradasPorFacturar.movimientoId,
      origenDelCosto: entradasPorFacturar.origenDelCosto,
      ivaEstimado: entradasPorFacturar.ivaEstimado,
    })
    .from(entradasPorFacturar)
    .where(inArray(entradasPorFacturar.movimientoId, movimientoIds));

type Estimacion = Awaited<ReturnType<typeof estimacionesDe>>[number];

function pendientesDe(saldos: SaldoDeEntrada[], estimaciones: Estimacion[]): PendientePorFacturarDto[] {
  return saldos.map((saldo) => ({
    movimientoId: saldo.movimientoId,
    articuloId: saldo.articuloId,
    cantidad: deDiezmilesimas(saldo.cantidad),
    porFacturar: deDiezmilesimas(porFacturarDe(saldo)),
    origenDelCosto: estimaciones.find((e) => e.movimientoId === saldo.movimientoId)!.origenDelCosto,
  }));
}

/** La foto de cómo va la entrada: lo pendiente, lo ligado, lo dado de baja, lo anotado sin precio y el IVA que vendrá. */
async function detalleDe(documento: DocumentoDto) {
  const saldos = await new RenglonesPorFacturarDrizzle().saldos(documento.id);
  const estimaciones = saldos.length > 0 ? await estimacionesDe(saldos.map((s) => s.movimientoId)) : [];
  const sinPrecio: RenglonSinPrecioDto[] = documento.renglones.length > 0 ? [] : await anotados(documento.id);
  const iva = estimaciones.reduce((suma, e) => suma + aCentavosEnteros(e.ivaEstimado), 0n);
  const total = (campo: 'ligada' | 'deBaja') => saldos.reduce((suma, saldo) => suma + saldo[campo], 0n);
  return {
    situacion: situacionDe({
      estado: documento.estado,
      porFacturar: saldos.map(porFacturarDe),
      ligada: total('ligada') > 0n,
      deBaja: total('deBaja') > 0n,
    }),
    ...(await cierresDe(saldos.map((s) => s.movimientoId))),
    ivaEstimado: deCentavosEnteros(iva),
    porFacturar: pendientesDe(saldos, estimaciones),
    sinPrecio,
  };
}

const fotos = new FotosDeValesDrizzle();

async function armar(filas: DocumentoDto[]): Promise<EntradaPorFacturarDto[]> {
  if (filas.length === 0) return [];
  const propios = await propiosDe(filas.map((d) => d.id));
  const armadas: EntradaPorFacturarDto[] = [];
  // En serie: todas van sobre la misma conexión de la transacción.
  for (const documento of filas) {
    const { archivoDelValeId, ...suyos } = propios.get(documento.id)!;
    const fotoRepetida = archivoDelValeId ? await fotos.repetida(archivoDelValeId) : false;
    const senales = await senalesDe(documento.id);
    armadas.push({ ...documento, ...suyos, ...senales, fotoRepetida, ...(await detalleDe(documento)) });
  }
  return armadas;
}

/** Las entradas por facturar; la seguridad por bodega de los documentos limita lo que cada quien ve. */
export class ConsultasDeEntradasPorFacturarDrizzle implements ConsultasDeEntradasPorFacturar {
  private readonly consultas = new ConsultasDeDocumentosDrizzle();

  async listar(filtros: FiltrosDeEntradasPorFacturar): Promise<EntradaPorFacturarDto[]> {
    return armar(await this.consultas.listar({ ...filtros, clase: 'entrada_por_facturar' }));
  }

  async obtener(documentoId: string): Promise<EntradaPorFacturarDto> {
    const documento = await this.consultas.obtener(documentoId);
    if (documento.clase !== 'entrada_por_facturar') throw new RecursoNoEncontrado('La entrada');
    return (await armar([documento]))[0]!;
  }

  async opciones(): Promise<OpcionesParaAnotar> {
    const transaccion = transaccionEnCurso();
    const deProveedores = await transaccion
      .select({ id: proveedores.id, nombre: terceros.nombreMostrar })
      .from(proveedores)
      .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
      .where(and(eq(proveedores.activo, true), eq(terceros.activo, true)))
      .orderBy(terceros.nombreMostrar);
    const deCombustibles = await transaccion
      .select({ id: combustibles.id, nombre: combustibles.nombre })
      .from(combustibles)
      .where(eq(combustibles.activo, true))
      .orderBy(combustibles.nombre);
    return { proveedores: deProveedores, combustibles: deCombustibles };
  }
}
