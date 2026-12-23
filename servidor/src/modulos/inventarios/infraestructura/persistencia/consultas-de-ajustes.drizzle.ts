import { and, asc, desc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AjusteDto, FiltrosDeAjustes, LineaDeAjusteDto } from '../../aplicacion/dto/ajuste.dto.js';
import type { ConsultasDeAjustes } from '../../aplicacion/puertos/entorno-de-ajustes.js';
import { ajustes } from './ajustes.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { articulos } from './articulos.tablas.js';
import { bodegas } from './bodegas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { lineasDeAjuste } from './lineas-de-ajuste.tablas.js';
import { lotes } from './lotes.tablas.js';
import { unidades } from './unidades.tablas.js';
import { aDiezmilesimas } from '../../dominio/decimales.js';
import { conSoporteDeLaLinea } from '../../dominio/soporte-de-faltante.js';

const LIMITE_DE_LISTA = 500;

function condiciones(filtros: FiltrosDeAjustes): SQL[] {
  const lista: SQL[] = [];
  if (filtros.estado) lista.push(eq(ajustes.estado, filtros.estado));
  if (filtros.bodegaId) lista.push(eq(ajustes.bodegaId, filtros.bodegaId));
  if (filtros.desde) lista.push(gte(ajustes.fecha, filtros.desde));
  if (filtros.hasta) lista.push(lte(ajustes.fecha, filtros.hasta));
  return lista;
}

const cabeceras = () =>
  transaccionEnCurso()
    .select({
      ajuste: ajustes,
      bodegaNombre: bodegas.nombre,
      documentoId: documentos.id,
      nombres: usuarios.nombres,
      apellidos: usuarios.apellidos,
    })
    .from(ajustes)
    .innerJoin(bodegas, eq(bodegas.id, ajustes.bodegaId))
    .leftJoin(documentos, eq(documentos.ajusteId, ajustes.id))
    .leftJoin(usuarios, eq(usuarios.id, ajustes.aprobadoPor));

type Cabecera = Awaited<ReturnType<typeof cabeceras>>[number];

/** Las líneas de los ajustes, leídas unidas a su ajuste (la seguridad por bodega las protege). */
const lineasDe = (ajusteIds: readonly string[]) =>
  transaccionEnCurso()
    .select({
      linea: lineasDeAjuste,
      articuloCodigo: articulos.codigo,
      articuloNombre: articulos.nombre,
      unidadBaseNombre: unidades.nombre,
      loteCodigo: lotes.codigo,
    })
    .from(lineasDeAjuste)
    .innerJoin(ajustes, eq(ajustes.id, lineasDeAjuste.ajusteId))
    .innerJoin(articulos, eq(articulos.id, lineasDeAjuste.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .leftJoin(lotes, eq(lotes.id, lineasDeAjuste.loteId))
    .where(inArray(lineasDeAjuste.ajusteId, [...ajusteIds]))
    .orderBy(asc(lineasDeAjuste.ajusteId), asc(lineasDeAjuste.orden));

type FilaDeLinea = Awaited<ReturnType<typeof lineasDe>>[number];

function aLineaDto({ linea, ...nombres }: FilaDeLinea): LineaDeAjusteDto {
  return {
    id: linea.id,
    articuloId: linea.articuloId,
    ...nombres,
    loteId: linea.loteId,
    cantidad: linea.cantidad,
    causa: linea.causa,
    movimientoDeOrigenId: linea.movimientoDeOrigenId,
    soporteNumero: linea.soporteNumero,
    tieneArchivo: linea.soporteArchivoId !== null,
    conSoporte: conSoporteDeLaLinea({ ...linea, cantidad: aDiezmilesimas(linea.cantidad) }),
    costoTotal: linea.costoTotal,
    requiereFactura: linea.requiereFactura,
    observacion: linea.observacion,
  };
}

/** Quién aprobó y si fue la misma persona que anuló la venta. */
const aprobacionDe = ({ ajuste, nombres, apellidos }: Cabecera) => ({
  aprobadoEn: ajuste.aprobadoEn?.toISOString() ?? null,
  aprobadoPorNombre: nombres ? `${nombres} ${apellidos ?? ''}`.trim() : null,
  autoaprobada: ajuste.origen === 'venta_anulada' && ajuste.aprobadoPor === ajuste.creadoPor,
});

function aAjusteDto(cabecera: Cabecera, lineas: LineaDeAjusteDto[]): AjusteDto {
  const { ajuste, bodegaNombre, documentoId } = cabecera;
  return {
    ...aprobacionDe(cabecera),
    id: ajuste.id,
    numero: ajuste.numero,
    fecha: ajuste.fecha,
    bodegaId: ajuste.bodegaId,
    bodegaNombre,
    origen: ajuste.origen,
    conteoId: ajuste.conteoId,
    estado: ajuste.estado,
    observaciones: ajuste.observaciones,
    rechazadoEn: ajuste.rechazadoEn?.toISOString() ?? null,
    motivoDeRechazo: ajuste.motivoDeRechazo,
    motivoDeAnulacion: ajuste.motivoDeAnulacion,
    documentoId,
    requiereFactura: lineas.some((linea) => linea.requiereFactura),
    avisos: [],
    lineas,
  };
}

async function armar(filas: readonly Cabecera[]): Promise<AjusteDto[]> {
  if (filas.length === 0) return [];
  const porAjuste = new Map<string, LineaDeAjusteDto[]>();
  for (const fila of await lineasDe(filas.map((f) => f.ajuste.id))) {
    const lista = porAjuste.get(fila.linea.ajusteId) ?? [];
    lista.push(aLineaDto(fila));
    porAjuste.set(fila.linea.ajusteId, lista);
  }
  return filas.map((fila) => aAjusteDto(fila, porAjuste.get(fila.ajuste.id) ?? []));
}

/** Los ajustes con sus líneas; la seguridad por bodega limita lo que cada usuario ve. */
export class ConsultasDeAjustesDrizzle implements ConsultasDeAjustes {
  async listar(filtros: FiltrosDeAjustes): Promise<AjusteDto[]> {
    const filas = await cabeceras()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(ajustes.fecha), desc(ajustes.numero))
      .limit(LIMITE_DE_LISTA);
    return armar(filas);
  }

  async obtener(id: string): Promise<AjusteDto> {
    const filas = await cabeceras().where(eq(ajustes.id, id));
    if (filas.length === 0) throw new RecursoNoEncontrado('El ajuste');
    return (await armar(filas))[0]!;
  }
}
