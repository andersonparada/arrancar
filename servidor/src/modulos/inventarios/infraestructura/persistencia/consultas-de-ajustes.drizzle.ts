import { and, asc, desc, eq, gte, inArray, lte, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AjusteDto, FiltrosDeAjustes, LineaDeAjusteDto } from '../../aplicacion/dto/ajuste.dto.js';
import type { SoporteYFacturaDeLineaDto } from '../../aplicacion/dto/soporte-y-factura.dto.js';
import { soporteYFacturaDeAjuste, soporteYFacturaDeLinea } from '../../aplicacion/dto/soporte-y-factura.dto.js';
import type { ConsultasDeAjustes, DatosFiscalesParaIva } from '../../aplicacion/puertos/entorno-de-ajustes.js';
import type { CostoDeFaltante, LineaConFactura } from '../../aplicacion/puertos/soporte-y-factura.js';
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
import { calculosDeLosAjustes } from './calculos-de-los-ajustes.consulta.js';
import { costosDeFaltantes } from './costos-del-faltante.consulta.js';
import { FACTURA_PENDIENTE } from './factura-pendiente.sql.js';
import { aLineaConFactura } from './linea-con-factura.mapeador.js';

const LIMITE_DE_LISTA = 500;

const conFacturaPendiente = sql`exists (select 1 from inventarios.lineas_de_ajuste l
  join inventarios.ajustes a on a.id = l.ajuste_id where l.ajuste_id = ${ajustes.id} and ${FACTURA_PENDIENTE})`;

function condiciones(filtros: FiltrosDeAjustes): SQL[] {
  const lista: SQL[] = [];
  if (filtros.estado) lista.push(eq(ajustes.estado, filtros.estado));
  if (filtros.bodegaId) lista.push(eq(ajustes.bodegaId, filtros.bodegaId));
  if (filtros.desde) lista.push(gte(ajustes.fecha, filtros.desde));
  if (filtros.hasta) lista.push(lte(ajustes.fecha, filtros.hasta));
  if (filtros.factura === 'pendiente') lista.push(conFacturaPendiente);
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
      resueltaPorNombre: sql<string | null>`trim(${usuarios.nombres} || ' ' || ${usuarios.apellidos})`,
    })
    .from(lineasDeAjuste)
    .innerJoin(ajustes, eq(ajustes.id, lineasDeAjuste.ajusteId))
    .innerJoin(articulos, eq(articulos.id, lineasDeAjuste.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .leftJoin(lotes, eq(lotes.id, lineasDeAjuste.loteId))
    .leftJoin(usuarios, eq(usuarios.id, lineasDeAjuste.facturaResueltaPor))
    .where(inArray(lineasDeAjuste.ajusteId, [...ajusteIds]))
    .orderBy(asc(lineasDeAjuste.ajusteId), asc(lineasDeAjuste.orden));

type FilaDeLinea = Awaited<ReturnType<typeof lineasDe>>[number];

type DatosDeLaLinea = Omit<LineaDeAjusteDto, keyof SoporteYFacturaDeLineaDto>;

function datosDeLaLinea({ linea, resueltaPorNombre: _quien, ...nombres }: FilaDeLinea): DatosDeLaLinea {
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
    ivaPorConfirmar: linea.ivaPorConfirmar,
    observacion: linea.observacion,
  };
}

const esAutoaprobada = ({ origen, aprobadoPor, creadoPor, aprobadoPorElDueno }: Cabecera['ajuste']): boolean =>
  aprobadoPorElDueno ||
  ((origen === 'venta_anulada' || origen === 'produccion') && aprobadoPor !== null && aprobadoPor === creadoPor);

/** Quién aprobó y si fue la misma persona que registró, anuló la venta o anotó la pérdida. */
const aprobacionDe = ({ ajuste, nombres, apellidos }: Cabecera) => ({
  aprobadoEn: ajuste.aprobadoEn?.toISOString() ?? null,
  aprobadoPorNombre: nombres ? `${nombres} ${apellidos ?? ''}`.trim() : null,
  autoaprobada: esAutoaprobada(ajuste),
  aprobadoPorElDueno: ajuste.aprobadoPorElDueno,
});

/** Lo que se necesita de todo el ajuste para armar cada una de sus líneas. */
interface DatosDelAjuste {
  regimenDeIva: string | null;
  costos: ReadonlyMap<string, CostoDeFaltante>;
}

function lineasDto({ ajuste }: Cabecera, filas: readonly FilaDeLinea[], datos: DatosDelAjuste) {
  const lineas: LineaConFactura[] = filas.map(({ linea }) => aLineaConFactura(linea));
  const contexto = { estadoDelAjuste: ajuste.estado, regimenDeIva: datos.regimenDeIva, lineas };
  const dtos = filas.map((fila, indice) => {
    const linea = lineas[indice]!;
    const respuesta = {
      motivo: fila.linea.motivoSinFactura,
      resueltaEn: fila.linea.facturaResueltaEn,
      resueltaPorNombre: fila.resueltaPorNombre,
    };
    const soporte = soporteYFacturaDeLinea(linea, { ...contexto, costo: datos.costos.get(linea.id) }, respuesta);
    return { ...datosDeLaLinea(fila), ...soporte };
  });
  return { lineas: dtos, delAjuste: soporteYFacturaDeAjuste(contexto, dtos) };
}

/** Lo que dice cómo dejó de valer: rechazado o anulado. */
const bajasDe = ({ rechazadoEn, motivoDeRechazo, motivoDeAnulacion }: Cabecera['ajuste']) => ({
  rechazadoEn: rechazadoEn?.toISOString() ?? null,
  motivoDeRechazo,
  motivoDeAnulacion,
});

function aAjusteDto(
  cabecera: Cabecera,
  { lineas, delAjuste }: ReturnType<typeof lineasDto>,
): Omit<AjusteDto, 'mermas'> {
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
    ...bajasDe(ajuste),
    documentoId,
    requiereFactura: lineas.some((linea) => linea.requiereFactura),
    avisos: [],
    ...delAjuste,
    lineas,
  };
}

/** Las líneas de cada ajuste, con lo que cuestan hoy las marcadas y el régimen a la fecha de cada uno. */
async function armar(filas: readonly Cabecera[], fiscal: DatosFiscalesParaIva): Promise<AjusteDto[]> {
  if (filas.length === 0) return [];
  const todas = await lineasDe(filas.map((f) => f.ajuste.id));
  const marcadas = todas.filter(({ linea }) => linea.requiereFactura).map(({ linea }) => linea.id);
  const costos = await costosDeFaltantes(marcadas);
  const regimenes = new Map<string, string | null>();
  for (const { ajuste } of filas) {
    if (!regimenes.has(ajuste.fecha)) regimenes.set(ajuste.fecha, await fiscal.regimenDeIvaEn(ajuste.fecha));
  }
  const porAjuste = new Map<string, FilaDeLinea[]>();
  for (const fila of todas) porAjuste.set(fila.linea.ajusteId, [...(porAjuste.get(fila.linea.ajusteId) ?? []), fila]);
  const mermas = await calculosDeLosAjustes(filas.map((f) => f.ajuste.id));
  return filas.map((cabecera) => {
    const { id, fecha } = cabecera.ajuste;
    const datos = { regimenDeIva: regimenes.get(fecha)!, costos };
    const dto = aAjusteDto(cabecera, lineasDto(cabecera, porAjuste.get(id) ?? [], datos));
    return { ...dto, mermas: mermas.get(id) ?? [] };
  });
}

/** Los ajustes con sus líneas; la seguridad por bodega limita lo que cada usuario ve. */
export class ConsultasDeAjustesDrizzle implements ConsultasDeAjustes {
  constructor(private readonly fiscal: DatosFiscalesParaIva) {}

  async listar(filtros: FiltrosDeAjustes): Promise<AjusteDto[]> {
    const filas = await cabeceras()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(ajustes.fecha), desc(ajustes.numero))
      .limit(LIMITE_DE_LISTA);
    return armar(filas, this.fiscal);
  }

  async obtener(id: string): Promise<AjusteDto> {
    const filas = await cabeceras().where(eq(ajustes.id, id));
    if (filas.length === 0) throw new RecursoNoEncontrado('El ajuste');
    return (await armar(filas, this.fiscal))[0]!;
  }
}
