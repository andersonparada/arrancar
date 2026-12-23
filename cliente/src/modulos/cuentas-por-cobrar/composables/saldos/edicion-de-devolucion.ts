import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  MedioDeDevolucion,
  NotaConSaldo,
  ReciboConSaldo,
  SaldoAFavor,
  SolicitudDeDevolucion,
} from '../../servicios/tipos-de-saldos';
import type { MedioDeCobro } from '../../servicios/tipos-de-cobros';
import { creaMovimiento, datosDelMedio, erroresDelMedio, NOMBRES_DE_MEDIOS } from './medios-de-devolucion';
import { detalleDelRecibo, tituloDelRecibo } from './edicion-de-recibo';
import type { OperacionDeDevolucion } from './hashes-de-saldos';

type Errores = Record<string, string>;

/** De dónde puede salir el dinero: un recibo (`r:`) o una nota (`n:`). */
export interface Origen {
  clave: string;
  id: string;
  esRecibo: boolean;
  titulo: string;
  detalle: string;
  libre: string;
  pideSegundaPersona: boolean;
  efectivoPorDepositar: boolean;
  /** Con qué pagó el cliente; nulo en una nota de crédito. */
  medio: MedioDeCobro | null;
}

const origenDeRecibo = (recibo: ReciboConSaldo): Origen => ({
  clave: `r:${recibo.cobroId}`,
  id: recibo.cobroId,
  esRecibo: true,
  titulo: tituloDelRecibo(recibo),
  detalle: detalleDelRecibo(recibo),
  libre: recibo.libre,
  pideSegundaPersona: recibo.pideSegundaPersona,
  efectivoPorDepositar: recibo.efectivoPorDepositar,
  medio: recibo.medio,
});

const origenDeNota = ({ abonoId, documento, fecha, libre }: NotaConSaldo): Origen => ({
  clave: `n:${abonoId}`,
  id: abonoId,
  esRecibo: false,
  titulo: documento,
  detalle: formatearFecha(fecha),
  libre,
  pideSegundaPersona: false,
  efectivoPorDepositar: false,
  medio: null,
});

export function origenesDe(saldo: SaldoAFavor | null): Origen[] {
  if (!saldo) return [];
  return [...saldo.recibos.map(origenDeRecibo), ...saldo.notas.map(origenDeNota)];
}

export interface EdicionDeDevolucion {
  /** Cuánto se devuelve de cada origen (por clave); solo están los marcados. */
  montos: Record<string, string>;
  fecha: string;
  motivo: string;
  medio: MedioDeDevolucion | null;
  cuentaBancariaId: string | null;
  chequeraId: string | null;
  beneficiario: string;
  referencia: string;
  noNegociable: boolean;
  /** Quién recibe el dinero; se propone el nombre del cliente. */
  recibidoPor: string;
}

export const edicionDeDevolucionVacia = (hoy: string): EdicionDeDevolucion => ({
  montos: {},
  fecha: hoy,
  motivo: '',
  medio: null,
  cuentaBancariaId: null,
  chequeraId: null,
  beneficiario: '',
  referencia: '',
  noNegociable: true,
  recibidoPor: '',
});

const centavosDe = (texto: string): number => aCentavos(texto) ?? 0;

/** Los orígenes con un monto escrito, con sus centavos. */
export function origenesElegidos(edicion: EdicionDeDevolucion, origenes: Origen[]) {
  return origenes
    .map((origen) => ({ ...origen, centavos: centavosDe(edicion.montos[origen.clave] ?? '') }))
    .filter(({ centavos }) => centavos > 0);
}

export const totalDeDevolucion = (edicion: EdicionDeDevolucion, origenes: Origen[]): number =>
  origenesElegidos(edicion, origenes).reduce((suma, { centavos }) => suma + centavos, 0);

function erroresDeLosOrigenes(edicion: EdicionDeDevolucion, origenes: Origen[]): Errores {
  const errores: Errores = {};
  for (const origen of origenes) {
    const escrito = (edicion.montos[origen.clave] ?? '').trim();
    if (!escrito) continue;
    const centavos = centavosDe(escrito);
    if (centavos <= 0) errores[origen.clave] = 'Escriba un monto mayor que cero, con hasta dos decimales.';
    else if (centavos > centavosDe(origen.libre))
      errores[origen.clave] = `Solo tiene ${formatearMonto(origen.libre)} a favor.`;
  }
  if (totalDeDevolucion(edicion, origenes) === 0) errores.origenes = 'Marque de qué saldo sale el dinero.';
  return errores;
}

export function erroresDeDevolucion(edicion: EdicionDeDevolucion, origenes: Origen[], bancosActivo: boolean): Errores {
  const errores = { ...erroresDeLosOrigenes(edicion, origenes), ...erroresDelMedio(edicion, bancosActivo) };
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la devolución.';
  if (!edicion.recibidoPor.trim()) errores.recibidoPor = 'Escriba quién recibe el dinero.';
  if (!edicion.motivo.trim()) errores.motivo = 'Escriba por qué se devuelve: queda registrado.';
  return errores;
}

export function solicitudDeDevolucion(
  clienteId: string,
  edicion: EdicionDeDevolucion,
  { origenes, bancosActivo }: { origenes: Origen[]; bancosActivo: boolean },
): SolicitudDeDevolucion {
  return {
    clienteId,
    fecha: edicion.fecha,
    motivo: edicion.motivo.trim(),
    recibidoPor: edicion.recibidoPor.trim(),
    origenes: origenesElegidos(edicion, origenes).map(({ esRecibo, id, centavos }) => ({
      ...(esRecibo ? { cobroId: id } : { abonoId: id }),
      monto: centavosATexto(centavos),
    })),
    medio: edicion.medio!,
    ...datosDelMedio(edicion, bancosActivo),
  };
}

export const operacionDeDevolucion = (solicitud: SolicitudDeDevolucion): OperacionDeDevolucion => ({
  clienteId: solicitud.clienteId,
  fecha: solicitud.fecha,
  medio: solicitud.medio,
  origenes: solicitud.origenes.map(({ cobroId, abonoId, monto }) => ({
    id: (cobroId ?? abonoId)!,
    centavos: centavosDe(monto),
  })),
});

/** Los errores del servidor `origenes.N` vuelven a la fila de su recibo o nota. */
export function erroresPorOrigen(errores: Errores, edicion: EdicionDeDevolucion, origenes: Origen[]): Errores {
  const elegidos = origenesElegidos(edicion, origenes);
  return Object.fromEntries(
    Object.entries(errores).map(([campo, mensaje]) => {
      const partes = /^origenes\.(\d+)/.exec(campo);
      return [partes ? (elegidos[Number(partes[1])]?.clave ?? 'origenes') : campo, mensaje];
    }),
  );
}

/** Lo que va a pasar al devolver, para leerlo antes de confirmar. */
export function resumenDeDevolucion(
  cliente: string,
  solicitud: SolicitudDeDevolucion,
  { pideSegundaPersona, bancosActivo }: { pideSegundaPersona: boolean; bancosActivo: boolean },
): string {
  const total = solicitud.origenes.reduce((suma, { monto }) => suma + centavosDe(monto), 0);
  const medio = NOMBRES_DE_MEDIOS[solicitud.medio].toLowerCase();
  const lineas = [
    `Se le devuelven ${formatearMonto(centavosATexto(total))} a ${cliente} con ${medio}; recibe ${solicitud.recibidoPor}.`,
  ];
  if (!creaMovimiento(solicitud.medio, bancosActivo)) {
    lineas.push('No se crea ningún movimiento en el banco: entregue el dinero usted.');
  } else if (solicitud.medio === 'cheque') lineas.push('Se emite el cheque de la cuenta.');
  else lineas.push('Se anota una nota de débito en la cuenta.');
  if (pideSegundaPersona) lineas.push('Sale de un cobro directo: otra persona debe autorizarlo.');
  return lineas.join(' ');
}
