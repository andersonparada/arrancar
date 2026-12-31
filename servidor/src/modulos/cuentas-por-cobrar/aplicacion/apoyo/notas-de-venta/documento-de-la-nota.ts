import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PedidoDeEmision } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { aLineaDeDocumento, emitidoEn, lineasFacturables } from '../../../dominio/documento-por-certificar.js';
import { lineasPorElegir, tratamientoDeLaNota, type TipoDeNotaDeVenta } from '../../../dominio/nota-de-venta.js';
import { RECURSO_DE_NOTAS_DE_VENTA, type DependenciasDeNotasDeVenta } from './dependencias.js';
import type { SituacionDeLaVenta } from './situacion.js';

const LARGO_DEL_MOTIVO = 200;
export const DESCRIPCION_DEL_INTERES = 'Intereses por mora';

export interface NotaPorArmar {
  operador: Operador;
  situacion: SituacionDeLaVenta;
  notaId: string;
  tipoDte: TipoDeNotaDeVenta;
  montoCentavos: number;
  motivo: string;
  interes: boolean;
  lineaId?: string | null;
  hoy: string;
}

/** El interés es un servicio; lo demás es un bien si lo que corrige son bienes. */
function lineaDeLaNota({ situacion, montoCentavos, motivo, interes, lineaId }: NotaPorArmar) {
  const facturadas = lineasFacturables(situacion.detalle.lineas);
  const elegida = lineasPorElegir(situacion.detalle.lineas).filter((linea) => linea.lineaId === lineaId);
  const corregidas = elegida.length > 0 ? elegida : facturadas;
  const soloBienes = corregidas.every((linea) => linea.tipo !== 'servicio');
  return aLineaDeDocumento({
    tipo: !interes && soloBienes ? 'producto' : 'servicio',
    descripcion: interes ? DESCRIPCION_DEL_INTERES : motivo.slice(0, LARGO_DEL_MOTIVO),
    cantidad: '1',
    precioUnitarioCentavos: montoCentavos,
    descuentoCentavos: 0,
    totalCentavos: montoCentavos,
    conceptoDeIngresoId: null,
    ...tratamientoDeLaNota(situacion.detalle.lineas, lineaId, interes),
  });
}

const notaSobre = ({ factura, detalle }: SituacionDeLaVenta, motivo: string) => ({
  tipoDte: detalle.tipoDte,
  autorizacion: factura.autorizacion,
  serie: factura.serie,
  numero: factura.numero,
  fechaDeEmision: factura.fechaDeEmision,
  motivo: motivo.slice(0, LARGO_DEL_MOTIVO),
});

async function documentoDe(dependencias: DependenciasDeNotasDeVenta, nota: NotaPorArmar) {
  const { operador, situacion, hoy } = nota;
  const { detalle } = situacion;
  const emisor = await dependencias.emisores.de(operador.empresaId, detalle.localidadId);
  const ficha = await dependencias.clientes.ficha(situacion.venta.clienteId!);
  return {
    tipoDte: nota.tipoDte,
    emitidoEn: emitidoEn(hoy, dependencias.ahora()),
    fechaDeEntrega: null,
    emisor: { ...emisor, regimenIva: detalle.regimenIva ?? '' },
    receptor: { ...detalle.receptor, correo: ficha?.correo ?? null, direccion: null },
    lineas: [lineaDeLaNota(nota)],
    totalCentavos: nota.montoCentavos,
    abonos: [],
    notaSobre: notaSobre(situacion, nota.motivo),
  };
}

/** La solicitud de la nota, por la conexión por la que salió la factura. */
export async function pedidoDeLaNota(
  dependencias: DependenciasDeNotasDeVenta,
  nota: NotaPorArmar,
): Promise<PedidoDeEmision> {
  const { operador, situacion, notaId } = nota;
  const solicitud = await dependencias.facturas.deLaVenta(operador, situacion.venta.id);
  return {
    ...{ recurso: RECURSO_DE_NOTAS_DE_VENTA, documentoId: notaId },
    conexionId: solicitud?.conexionId ?? situacion.detalle.conexionId,
    documento: await documentoDe(dependencias, nota),
    topeDeConsumidorFinalCentavos: await dependencias.ajustes.topeDeConsumidorFinalCentavos(operador),
    notaAConsumidorFinal: situacion.detalle.receptor.clase === 'cf',
  };
}

/** La línea con que la nota se anota en el Libro de ventas. */
export const lineaDelLibro = (
  { detalle }: Pick<SituacionDeLaVenta, 'detalle'>,
  datos: {
    conceptoDeIngresoId: string;
    montoCentavos: number;
    motivo: string;
    interes: boolean;
    lineaId?: string | null;
  },
) => ({
  conceptoDeIngresoId: datos.conceptoDeIngresoId,
  descripcion: datos.interes ? DESCRIPCION_DEL_INTERES : datos.motivo.slice(0, LARGO_DEL_MOTIVO),
  totalCentavos: datos.montoCentavos,
  claseFiscal: tratamientoDeLaNota(detalle.lineas, datos.lineaId, datos.interes).claseFiscal,
});
