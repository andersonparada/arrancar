import type { CobradoEnLaVenta } from '../../../../core/contratos/cuentas-por-cobrar-certificacion.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DocumentoDeVentaParaDestino,
  LiquidacionEnEvento,
} from '../../../../core/contratos/libro-de-ventas.contratos.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import { DocumentoDeVentaAnulado, type DatosDelDocumentoRegistrado } from '../../../dominio/eventos.js';
import type { LiquidacionDeDocumento } from '../../../dominio/liquidacion/liquidacion-de-documento.js';
import { claseDeDocumento } from '../../../dominio/tipos-de-documento.js';
import type {
  LigaPreparada,
  RegularizacionEnEvento,
} from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

import type { DocumentoDeVentaFichaDto } from '../../dto/documento-de-venta.dto.js';
import type { ContrapartidaDeAnulacion } from './liquidaciones-del-documento.js';

const MONEDA_DE_LOS_LIBROS = 'GTQ';

/**
 * Lo que recibe la cartera. Solo un documento con cliente va a ella (el dominio lo garantiza), así que `clienteId` no
 * es nulo aquí.
 */
export function paraElDestino(
  documento: DocumentoDeVenta,
  { tieneVentaDeActivo, sustituyeCargos }: { tieneVentaDeActivo: boolean; sustituyeCargos?: string[] | undefined },
): DocumentoDeVentaParaDestino {
  return {
    ...(sustituyeCargos?.length ? { sustituyeCargos } : {}),
    documentoId: documento.id,
    tipo: documento.tipo,
    clase: claseDeDocumento(documento.tipo),
    clienteId: documento.clienteId!,
    documentoAfectadoId: documento.documentoAfectadoId,
    facturaAnterior: documento.facturaAnterior,
    fechaEmision: documento.fechaEmision,
    totalCentavos: documento.totales.total,
    moneda: MONEDA_DE_LOS_LIBROS,
    tieneVentaDeActivo,
  };
}

/** La liquidación como viaja en los eventos: solo la clase y el monto en centavos. */
export const paraLosEventos = (liquidaciones: readonly LiquidacionDeDocumento[]): LiquidacionEnEvento[] =>
  liquidaciones.map((fila) => ({ clase: fila.clase, montoCentavos: fila.monto }));

/**
 * El evento de la anulación: su fecha, la contrapartida de la liquidación y lo que resuelve la cartera porque ya había
 * entrado a ella (sin filas de anulación pero con esto, no está «por clasificar»).
 */
export function eventoDeAnulacion(
  operador: Operador,
  documento: DocumentoDeVentaFichaDto,
  { filas, resueltoPorLaCartera }: ContrapartidaDeAnulacion,
): DocumentoDeVentaAnulado {
  return new DocumentoDeVentaAnulado({
    documentoId: documento.id,
    empresaId: operador.empresaId,
    destino: documento.destino,
    fechaDeAnulacion: documento.anulacion!.fecha,
    periodo: documento.periodo,
    fechaDeEmision: documento.fechaEmision,
    liquidacion: paraLosEventos(filas),
    resueltoPorLaCartera,
  });
}

const lineaDelEvento = (linea: DocumentoDeVenta['lineas'][number]) => ({
  conceptoDeIngresoId: linea.conceptoDeIngresoId,
  claseFiscal: linea.claseFiscal,
  baseCentavos: linea.base,
  ivaCentavos: linea.iva,
});

/** Lo que nació con el documento, para contarlo en su evento. */
interface LoQueNacioConElDocumento {
  liquidaciones: readonly LiquidacionDeDocumento[];
  tieneVentaDeActivo: boolean;
  retenciones: ReadonlyArray<{ monto: number }>;
  /** El dinero de la venta certificada sin ficha. */
  opciones?: { cobradoEnLaVenta?: CobradoEnLaVenta[] | undefined; yaEnLaCartera?: boolean | undefined };
  /** Las ventas ya anotadas que la factura cubre. */
  preparada?: LigaPreparada | null;
}

/** La factura del día no lleva ventas: ya están contadas y sin IVA pendiente, así que queda sin partida. */
const regularizacionDe = ({ ventas, delDia, soltadaEl }: LigaPreparada): RegularizacionEnEvento => ({
  ventas: delDia ? [] : ventas,
  ...(soltadaEl ? { noAntesDe: soltadaEl } : {}),
});

/**
 * Lo que cuenta el evento de que el documento quedó registrado: líneas con su concepto, clase fiscal, base e IVA, cómo
 * se liquidó si no va a la cartera (§24.8-B) y cuánto suman sus retenciones.
 */
export function paraElEvento(
  documento: DocumentoDeVenta,
  { liquidaciones, tieneVentaDeActivo, retenciones, opciones, preparada }: LoQueNacioConElDocumento,
): DatosDelDocumentoRegistrado {
  return {
    ...(preparada ? { regulariza: regularizacionDe(preparada) } : {}),
    ...(opciones?.cobradoEnLaVenta?.length ? { cobradoEnLaVenta: opciones.cobradoEnLaVenta } : {}),
    ...(opciones?.yaEnLaCartera ? { contraPorRegularizar: true } : {}),
    tieneVentaDeActivo,
    documentoId: documento.id,
    empresaId: documento.empresaId,
    tipo: documento.tipo,
    clienteId: documento.clienteId,
    periodo: documento.periodo,
    fechaEmision: documento.fechaEmision,
    totalCentavos: documento.totales.total,
    moneda: MONEDA_DE_LOS_LIBROS,
    destino: documento.destino,
    lineas: documento.lineas.map(lineaDelEvento),
    liquidacion: paraLosEventos(liquidaciones),
    retencionesCentavos: retenciones.reduce((suma, { monto }) => suma + monto, 0),
  };
}
