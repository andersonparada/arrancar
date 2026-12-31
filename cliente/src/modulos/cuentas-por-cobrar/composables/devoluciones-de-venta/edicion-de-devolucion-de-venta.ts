/** Lo escrito al devolver, qué le falta y lo que se manda. Sin Vue. */
import { centavosDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  DatosParaDevolver,
  DevolucionPedidaDeVenta,
  LineaParaDevolver,
  NotaPedida,
} from '../../servicios/devoluciones-de-venta.api';
import type { ClienteDeCaja } from '../../servicios/tipos-de-pagos-en-caja';
import {
  cantidadDe,
  comoCantidad,
  componentesDe,
  diezmilesimas,
  lineasVisibles,
  lotesConSaldo,
  parteDelComponente,
  pideLotes,
  totalQueVuelve,
  type CantidadesEscritas,
} from './cuentas-de-devolucion';
import { avisosDelSaldo, escritoDeLaNota, pideClienteDelSaldo } from './devolucion-certificada';
import {
  medioElegido,
  medioPropuesto,
  porBancos,
  repartoDe,
  type DineroEscrito,
  type Reparto,
} from './dinero-de-la-devolucion';
import {
  loHechoSinContestar,
  perdidaPedida,
  preguntasDeLaLinea,
  resumenDeLoHecho,
  type LoHechoEscrito,
} from './lo-hecho-al-momento';

export interface EdicionDeLaDevolucion extends CantidadesEscritas, DineroEscrito, LoHechoEscrito {
  referencia: string;
  recibidoPor: string;
  motivo: string;
  chequeraId: string | null;
  cuentaBancariaId: string | null;
  noNegociable: boolean;
  nota: Omit<NotaPedida, 'iva'> & { iva: string };
  usuarioDelTurno: string;
  contrasenaDelTurno: string;
  /** A nombre de quién queda el saldo de una venta con certificador y sin cliente. */
  clienteDelSaldo: ClienteDeCaja | null;
}

/** Una factura de pequeño contribuyente se rebaja con nota de abono; las demás, con nota de crédito. */
export const tipoDeNotaPropuesto = (tipoDeLaFactura: string | undefined): NotaPedida['tipoDte'] =>
  tipoDeLaFactura === 'FPEQ' || tipoDeLaFactura === 'FCAP' ? 'NABN' : 'NCRE';

export function edicionInicial(
  datos: DatosParaDevolver,
  { hoy, tipoDeLaFactura }: { hoy: string; tipoDeLaFactura?: string | undefined },
): EdicionDeLaDevolucion {
  const anotada = datos.nombreDelCliente === 'Cliente de mostrador' ? '' : datos.nombreDelCliente;
  const deLaNota = escritoDeLaNota(datos);
  return {
    ...{ destino: null, chequeConfirmado: false, medioId: medioPropuesto(datos), clienteDelSaldo: null },
    ...{ referencia: '', recibidoPor: anotada, motivo: '', chequeraId: null, cuentaBancariaId: null },
    ...{ noNegociable: true, usuarioDelTurno: '', contrasenaDelTurno: '' },
    ...loHechoSinContestar(),
    ...{ cantidades: deLaNota.cantidades, lotes: deLaNota.lotes, destinos: deLaNota.destinos },
    nota: {
      tipoDte: tipoDeNotaPropuesto(tipoDeLaFactura),
      ...{ serie: '', numero: '', autorizacion: '', fechaDeEmision: hoy, total: '', iva: '' },
    },
  };
}

export const repartoDeLaEdicion = (datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion): Reparto =>
  repartoDe(datos, totalQueVuelve(datos, edicion), edicion);

type LineaPedida = DevolucionPedidaDeVenta['lineas'][number];

function lineaPedida(linea: LineaParaDevolver, cantidad: number, edicion: EdicionDeLaDevolucion): LineaPedida {
  const lotes = pideLotes(linea)
    ? lotesConSaldo(linea)
        .map((s) => ({
          ...{ movimientoDeSalidaId: s.movimientoDeSalidaId },
          cantidad: comoCantidad(diezmilesimas(edicion.lotes[s.movimientoDeSalidaId]) ?? 0),
        }))
        .filter((lote) => lote.cantidad !== '0')
    : null;
  const destino = linea.seHaceAlVender ? edicion.destinos[linea.lineaId] : undefined;
  return {
    lineaId: linea.lineaId,
    cantidad: comoCantidad(cantidad),
    ...(lotes && { lotes }),
    ...(destino && { destinoDeReceta: destino }),
  };
}

/** De un combo, además, los componentes de los que hay que decir algo: de qué lotes salen o qué pasó con ellos. */
function lineasPedidas(datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion): LineaPedida[] {
  return lineasVisibles(datos).flatMap((linea) => {
    const cantidad = cantidadDe(linea, edicion) ?? 0;
    if (cantidad === 0) return [];
    const preguntados = preguntasDeLaLinea(datos, linea, edicion);
    const componentes = componentesDe(datos, linea)
      .filter((c) => pideLotes(c) || preguntados.includes(c))
      .map((c) => lineaPedida(c, parteDelComponente(linea, c, cantidad), edicion));
    return [lineaPedida(linea, cantidad, edicion), ...componentes];
  });
}

function entregaPedida(datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion, entregado: number) {
  const medio = entregado > 0 ? medioElegido(datos, edicion.medioId) : null;
  if (!medio) return { medioId: null, referencia: null, recibidoPor: null };
  const como = porBancos(datos, medio);
  return {
    medioId: medio.id,
    referencia: medio.esEfectivo ? null : edicion.referencia.trim(),
    recibidoPor: edicion.recibidoPor.trim(),
    ...(como === 'cheque' && { chequeraId: edicion.chequeraId!, noNegociable: edicion.noNegociable }),
    ...(como === 'nota_de_debito' && { cuentaBancariaId: edicion.cuentaBancariaId! }),
  };
}

function notaPedida({ nota }: EdicionDeLaDevolucion, total: number): NotaPedida {
  return {
    ...{ tipoDte: nota.tipoDte, serie: nota.serie.trim(), numero: nota.numero.trim() },
    ...{ autorizacion: nota.autorizacion.trim(), fechaDeEmision: nota.fechaDeEmision },
    total: centavosATexto(total),
    iva: nota.tipoDte === 'NCRE' && nota.iva.trim() ? centavosATexto(centavosDeMonto(nota.iva) ?? 0) : null,
  };
}

/** Lo que se manda, ya revisado. */
export function devolucionPedida(
  datos: DatosParaDevolver,
  edicion: EdicionDeLaDevolucion,
  { claveDeIdempotencia, soporteArchivoId = null }: { claveDeIdempotencia: string; soporteArchivoId?: string | null },
): DevolucionPedidaDeVenta {
  const { total, entregado, destino, aFavor } = repartoDeLaEdicion(datos, edicion);
  const delSaldo = pideClienteDelSaldo(datos, aFavor) ? edicion.clienteDelSaldo : null;
  return {
    claveDeIdempotencia,
    lineas: lineasPedidas(datos, edicion),
    motivo: edicion.motivo.trim(),
    destino,
    ...entregaPedida(datos, edicion, entregado),
    ...(datos.pagadaConCheque && { chequeConfirmado: edicion.chequeConfirmado }),
    ...(delSaldo && { clienteDelSaldoId: delSaldo.id }),
    nota: datos.clase === 'formal' && !datos.certificador ? notaPedida(edicion, total) : null,
    ...perdidaPedida(datos, edicion, soporteArchivoId),
  };
}

const dinero = (centavos: number) => formatearMonto(centavosATexto(centavos));

/** Quien autoriza ve que el cheque se dio por cobrado: también va en la huella de su autorización. */
const chequeDeclarado = ({ pagadaConCheque }: DatosParaDevolver, edicion: EdicionDeLaDevolucion, entregado: number) =>
  entregado && pagadaConCheque && edicion.chequeConfirmado
    ? ['Quien devuelve declara que el cheque del cliente ya se cobró.']
    : [];

function queSeDevuelve({ lineas }: DatosParaDevolver): string {
  if (lineas.every(({ tipo }) => tipo === 'servicio')) return 'Se rebajan servicios';
  return lineas.every((linea) => linea.seHaceAlVender) ? 'Se devuelve' : 'Vuelve mercadería';
}

const aNombreDe = (datos: DatosParaDevolver, { clienteDelSaldo }: EdicionDeLaDevolucion) =>
  datos.certificador?.sinCliente && clienteDelSaldo ? `de ${clienteDelSaldo.nombre}` : 'del cliente';

/** Quien autoriza sacar dinero de una factura que ya no se corrige tiene que leerlo. */
const avisoDeFueraDePlazo = (datos: DatosParaDevolver, entregado: number) =>
  datos.certificador?.camino === 'extemporanea' && entregado
    ? ['Este dinero viene de una devolución fuera de plazo: la factura y el IVA no cambian.']
    : [];

/** Lo que va a pasar, en frases, para confirmar y para quien autoriza. */
export function resumenDeLaDevolucion(datos: DatosParaDevolver, edicion: EdicionDeLaDevolucion): string {
  const reparto = repartoDeLaEdicion(datos, edicion);
  const { total, aLaDeuda, entregado, aFavor } = reparto;
  const medio = medioElegido(datos, edicion.medioId);
  return [
    `${queSeDevuelve(datos)} por ${dinero(total)} de la venta ${datos.numeroImpreso ?? ''}.`.replace(' .', '.'),
    ...resumenDeLoHecho(datos, edicion),
    ...(aLaDeuda ? [`Baja la deuda ${dinero(aLaDeuda)}.`] : []),
    ...(entregado ? [`Se entregan ${dinero(entregado)} (${medio?.nombre}) a ${edicion.recibidoPor.trim()}.`] : []),
    ...chequeDeclarado(datos, edicion, entregado),
    // Un nombre como «S.A.» ya trae su punto.
    ...(aFavor ? [`Quedan ${dinero(aFavor)} a favor ${aNombreDe(datos, edicion)}.`.replace(/\.\.$/, '.')] : []),
    ...avisoDeFueraDePlazo(datos, entregado),
    ...avisosDelSaldo(datos, reparto, edicion.clienteDelSaldo),
  ].join(' ');
}
