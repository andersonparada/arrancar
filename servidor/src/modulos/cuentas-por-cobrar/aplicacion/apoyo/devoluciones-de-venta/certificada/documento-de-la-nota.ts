import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { LineaDeFacturaDeUnaVenta } from '../../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { PedidoDeEmision } from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { tipoDeNotaDe } from '../../../../dominio/camino-de-devolucion.js';
import { aLineaDeDocumento, emitidoEn, type LineaPorCertificar } from '../../../../dominio/documento-por-certificar.js';
import { lineasDeLaNota, type LineaDeNota } from '../../../../dominio/lineas-de-la-nota.js';
import type { LineaCalculada } from '../../../../dominio/calculo-de-lineas.js';
import { lineasParaElLibro } from '../../../../dominio/venta-con-factura.js';
import type { VentaPorCertificar } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type { CertificacionGuardada } from '../../../puertos/puertos-de-certificaciones.js';
import type { PlanDeDevolucion } from '../preparador.js';
import { RECURSO_DE_LA_NOTA, type DependenciasDeDevolverConCertificador } from './dependencias.js';

const DIEZMILESIMAS = 10_000;
const LARGO_DEL_MOTIVO = 200;

export interface NotaPorPedir {
  operador: Operador;
  plan: PlanDeDevolucion;
  /** El trámite que la pide: es el documento de la solicitud. */
  tramiteId: string;
  motivo: string;
  hoy: string;
}

export interface NotaArmada {
  pedido: PedidoDeEmision;
  /** Las mismas líneas, como se anotan en el libro al certificarse. */
  lineasDelLibro: LineaDeFacturaDeUnaVenta[];
  /** La factura que corrige, en el Libro de ventas. */
  facturaEnElLibroId: string;
}

/** Lo que se devuelve de la línea de la factura: su misma clase fiscal, con la cantidad y el valor devueltos. */
function lineaDevuelta(factura: VentaPorCertificar, { vendida, cantidad, montoCentavos }: LineaDeNota) {
  const original: LineaPorCertificar = factura.lineas.find((linea) => linea.lineaId === vendida.lineaId)!;
  return aLineaDeDocumento({
    ...original,
    cantidad: (cantidad / DIEZMILESIMAS).toFixed(4),
    descuentoCentavos: 0,
    totalCentavos: montoCentavos,
  });
}

function lineasDelLibro(lineas: readonly LineaDeNota[]): LineaDeFacturaDeUnaVenta[] {
  const conClase = lineas.map(({ vendida }) => ({
    conceptoDeIngresoId: vendida.conceptoDeIngresoId,
    descripcion: vendida.descripcion,
    tipo: vendida.tipo,
    claseFiscal: vendida.claseFiscal as LineaCalculada['claseFiscal'],
  }));
  return lineasParaElLibro(
    conClase,
    lineas.map((linea) => linea.montoCentavos),
  );
}

const notaSobre = (factura: CertificacionGuardada, motivo: string) => ({
  tipoDte: factura.tipoDte as VentaPorCertificar['tipoDte'],
  autorizacion: factura.autorizacion,
  serie: factura.serie,
  numero: factura.numero,
  fechaDeEmision: factura.fechaDeEmision,
  motivo: motivo.slice(0, LARGO_DEL_MOTIVO),
});

async function documentoDe(dependencias: DependenciasDeDevolverConCertificador, datos: NotaPorPedir) {
  const { operador, plan, motivo, hoy } = datos;
  const { porCertificar, emisores, clientes, certificaciones, ahora } = dependencias;
  const venta = await porCertificar.leer(plan.venta.id);
  const factura = (await certificaciones.buscar(plan.venta.certificacionId!))!;
  const emisor = await emisores.de(operador.empresaId, venta.localidadId);
  const ficha = venta.clienteId ? await clientes.ficha(venta.clienteId) : null;
  const devueltas = lineasDeLaNota(plan.vendidas, plan.filas);
  const lineas = devueltas.map((linea) => lineaDevuelta(venta, linea));
  const documento = {
    tipoDte: tipoDeNotaDe(factura.tipoDte),
    emitidoEn: emitidoEn(hoy, ahora()),
    fechaDeEntrega: null,
    emisor: { ...emisor, regimenIva: venta.regimenIva ?? '' },
    receptor: { ...venta.receptor, correo: ficha?.correo ?? null, direccion: null },
    lineas,
    totalCentavos: lineas.reduce((suma, linea) => suma + linea.totalCentavos, 0),
    abonos: [],
    notaSobre: notaSobre(factura, motivo),
  };
  return { documento, venta, devueltas, facturaEnElLibroId: factura.documentoDeLibroId! };
}

/** La nota de crédito (o de abono) de lo que se devuelve, por la conexión por la que salió la factura. */
export async function armarLaNota(
  dependencias: DependenciasDeDevolverConCertificador,
  datos: NotaPorPedir,
): Promise<NotaArmada> {
  const { operador, plan, tramiteId } = datos;
  const { documento, venta, devueltas, facturaEnElLibroId } = await documentoDe(dependencias, datos);
  const solicitud = await dependencias.solicitudes.deLaVenta(operador, plan.venta.id);
  const pedido: PedidoDeEmision = {
    ...{ recurso: RECURSO_DE_LA_NOTA, documentoId: tramiteId, documento },
    conexionId: solicitud?.conexionId ?? venta.conexionId,
    topeDeConsumidorFinalCentavos: await dependencias.ajustes.topeDeConsumidorFinalCentavos(operador),
    notaAConsumidorFinal: venta.receptor.clase === 'cf',
  };
  return { pedido, lineasDelLibro: lineasDelLibro(devueltas), facturaEnElLibroId };
}
