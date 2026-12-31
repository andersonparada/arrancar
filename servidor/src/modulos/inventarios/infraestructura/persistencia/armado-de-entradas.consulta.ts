import { eq, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { DocumentoDto } from '../../aplicacion/dto/documento.dto.js';
import type {
  EntradaPorFacturarDto,
  PendientePorFacturarDto,
  RenglonSinPrecioDto,
} from '../../aplicacion/dto/entrada-por-facturar.dto.js';
import { porFacturarDe, type SaldoDeEntrada } from '../../dominio/devolucion-por-facturar.js';
import { aCentavosEnteros, deCentavosEnteros, deDiezmilesimas } from '../../dominio/decimales.js';
import { situacionDe } from '../../dominio/entrada-por-facturar.js';
import { agrupar } from './agrupar.js';
import { articulos } from './articulos.tablas.js';
import { documentos } from './documentos.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { cierresDe } from './ligas-de-la-entrada.consulta.js';
import { FotosDeValesDrizzle } from './fotos-de-vales.drizzle.js';
import { senalesDe } from './senales-de-la-entrada.consulta.js';
import { entradasPorFacturar, renglonesSinPrecio } from './por-facturar.tablas.js';
import { RenglonesPorFacturarDrizzle } from './renglones-por-facturar.drizzle.js';
import { unidades } from './unidades.tablas.js';

const unidadEscrita = alias(unidades, 'unidad_escrita');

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

const anotados = (documentoIds: string[]) =>
  transaccionEnCurso()
    .select({
      documentoId: renglonesSinPrecio.documentoId,
      orden: renglonesSinPrecio.orden,
      articuloId: renglonesSinPrecio.articuloId,
      articuloCodigo: articulos.codigo,
      articuloNombre: articulos.nombre,
      cantidad: renglonesSinPrecio.cantidad,
      unidadBaseNombre: unidades.nombre,
      cantidadEscrita: renglonesSinPrecio.cantidadEscrita,
      unidadEscritaSimbolo: unidadEscrita.simbolo,
      montoEscrito: renglonesSinPrecio.montoEscrito,
      precioConIva: renglonesSinPrecio.precioConIva,
      combustibleId: renglonesSinPrecio.combustibleId,
      galones: renglonesSinPrecio.galones,
    })
    .from(renglonesSinPrecio)
    .innerJoin(articulos, eq(articulos.id, renglonesSinPrecio.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .innerJoin(unidadEscrita, eq(unidadEscrita.id, renglonesSinPrecio.unidadEscritaId))
    .where(inArray(renglonesSinPrecio.documentoId, documentoIds))
    .orderBy(renglonesSinPrecio.orden);

const estimacionesDe = (movimientoIds: string[]) =>
  transaccionEnCurso()
    .select({
      movimientoId: entradasPorFacturar.movimientoId,
      origenDelCosto: entradasPorFacturar.origenDelCosto,
      ivaEstimado: entradasPorFacturar.ivaEstimado,
      unidadEscritaId: movimientos.unidadEscritaId,
    })
    .from(entradasPorFacturar)
    .innerJoin(movimientos, eq(movimientos.id, entradasPorFacturar.movimientoId))
    .where(inArray(entradasPorFacturar.movimientoId, movimientoIds));

type Estimacion = Awaited<ReturnType<typeof estimacionesDe>>[number];

function pendientesDe(saldos: SaldoDeEntrada[], estimaciones: Estimacion[]): PendientePorFacturarDto[] {
  return saldos.map((saldo, i) => ({
    movimientoId: saldo.movimientoId,
    articuloId: saldo.articuloId,
    cantidad: deDiezmilesimas(saldo.cantidad),
    porFacturar: deDiezmilesimas(porFacturarDe(saldo)),
    unidadEscritaId: estimaciones[i]!.unidadEscritaId,
    origenDelCosto: estimaciones[i]!.origenDelCosto,
  }));
}

type Cierres = Awaited<ReturnType<typeof cierresDe>>;

/** Todo lo que se necesita de las entradas, traído una sola vez para todas: el número de consultas no crece con ellas. */
async function lotesDe(filas: DocumentoDto[]) {
  const ids = filas.map((d) => d.id);
  const saldos = await new RenglonesPorFacturarDrizzle().saldosDe(ids);
  const movimientoIds = [...saldos.values()].flat().map((s) => s.movimientoId);
  const estimaciones = movimientoIds.length > 0 ? await estimacionesDe(movimientoIds) : [];
  const sinMovimientos = filas.filter((d) => d.renglones.length === 0).map((d) => d.id);
  const sinPrecio = sinMovimientos.length > 0 ? await anotados(sinMovimientos) : [];
  return {
    saldos,
    estimaciones: new Map(estimaciones.map((e) => [e.movimientoId, e])),
    sinPrecio: agrupar(
      sinPrecio,
      (fila) => fila.documentoId,
      ({ documentoId: _documento, ...renglon }): RenglonSinPrecioDto => renglon,
    ),
    cierres: await cierresDe(movimientoIds),
    senales: await senalesDe(ids),
  };
}

type Lotes = Awaited<ReturnType<typeof lotesDe>>;

function cierresDeLaEntrada(saldos: SaldoDeEntrada[], cierres: Cierres): Cierres {
  const suyos = new Set(saldos.map((s) => s.movimientoId));
  return {
    ligas: cierres.ligas.filter((liga) => suyos.has(liga.movimientoId)),
    bajas: cierres.bajas.filter((baja) => suyos.has(baja.movimientoId)),
  };
}

/** La foto de cómo va la entrada: lo pendiente, lo ligado, lo dado de baja, lo anotado sin precio y el IVA que vendrá. */
function detalleDe(documento: DocumentoDto, lotes: Lotes) {
  const saldos = lotes.saldos.get(documento.id) ?? [];
  const estimaciones = saldos.map((s) => lotes.estimaciones.get(s.movimientoId)!);
  const iva = estimaciones.reduce((suma, e) => suma + aCentavosEnteros(e.ivaEstimado), 0n);
  const total = (campo: 'ligada' | 'deBaja') => saldos.reduce((suma, saldo) => suma + saldo[campo], 0n);
  return {
    situacion: situacionDe({
      estado: documento.estado,
      porFacturar: saldos.map(porFacturarDe),
      ligada: total('ligada') > 0n,
      deBaja: total('deBaja') > 0n,
    }),
    ...cierresDeLaEntrada(saldos, lotes.cierres),
    ivaEstimado: deCentavosEnteros(iva),
    porFacturar: pendientesDe(saldos, estimaciones),
    sinPrecio: lotes.sinPrecio.get(documento.id) ?? [],
  };
}

/** Completa cada documento con lo propio de «Me llegó», en el mismo orden. */
export async function armarEntradas(filas: DocumentoDto[]): Promise<EntradaPorFacturarDto[]> {
  if (filas.length === 0) return [];
  const propios = await propiosDe(filas.map((d) => d.id));
  const fotos = [...propios.values()].flatMap((p) => p.archivoDelValeId ?? []);
  const repetidas = await new FotosDeValesDrizzle().repetidas(fotos);
  const lotes = await lotesDe(filas);
  return filas.map((documento) => {
    const { archivoDelValeId, ...suyos } = propios.get(documento.id)!;
    const fotoRepetida = archivoDelValeId ? repetidas.has(archivoDelValeId) : false;
    return { ...documento, ...suyos, ...lotes.senales(documento.id), fotoRepetida, ...detalleDe(documento, lotes) };
  });
}
