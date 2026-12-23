import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { MedioDeDevolucion, SaldoAFavor, SolicitudDeDevolucion } from '../../servicios/tipos-de-saldos';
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
}

export function origenesDe(saldo: SaldoAFavor | null): Origen[] {
  if (!saldo) return [];
  const recibos = saldo.recibos.map((recibo) => ({
    clave: `r:${recibo.cobroId}`,
    id: recibo.cobroId,
    esRecibo: true,
    titulo: tituloDelRecibo(recibo),
    detalle: detalleDelRecibo(recibo),
    libre: recibo.libre,
    pideSegundaPersona: recibo.pideSegundaPersona,
  }));
  const notas = saldo.notas.map(({ abonoId, documento, fecha, libre }) => ({
    clave: `n:${abonoId}`,
    id: abonoId,
    esRecibo: false,
    titulo: documento,
    detalle: formatearFecha(fecha),
    libre,
    pideSegundaPersona: false,
  }));
  return [...recibos, ...notas];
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

/** Con Bancos el dinero sale por cheque o nota de débito; sin Bancos no se pide nada. */
function erroresDelMedio(edicion: EdicionDeDevolucion, bancosActivo: boolean): Errores {
  if (!bancosActivo) return {};
  if (!edicion.medio) return { medio: 'Elija cheque o nota de débito.' };
  if (edicion.medio === 'cheque') return edicion.chequeraId ? {} : { chequeraId: 'Elija la chequera.' };
  return edicion.cuentaBancariaId ? {} : { cuentaBancariaId: 'Elija la cuenta bancaria.' };
}

export function erroresDeDevolucion(edicion: EdicionDeDevolucion, origenes: Origen[], bancosActivo: boolean): Errores {
  const errores = { ...erroresDeLosOrigenes(edicion, origenes), ...erroresDelMedio(edicion, bancosActivo) };
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la devolución.';
  if (!edicion.motivo.trim()) {
    errores.motivo = bancosActivo
      ? 'Escriba por qué se devuelve: queda registrado.'
      : 'Escriba por qué se devuelve y cómo se le entregó el dinero.';
  }
  return errores;
}

function datosDelBanco(edicion: EdicionDeDevolucion): Partial<SolicitudDeDevolucion> {
  const datos: Partial<SolicitudDeDevolucion> = { medio: edicion.medio! };
  const beneficiario = textoONulo(edicion.beneficiario);
  if (beneficiario) datos.beneficiario = beneficiario;
  if (edicion.medio === 'cheque') {
    return { ...datos, chequeraId: edicion.chequeraId!, noNegociable: edicion.noNegociable };
  }
  const referencia = textoONulo(edicion.referencia);
  if (referencia) datos.referencia = referencia;
  return { ...datos, cuentaBancariaId: edicion.cuentaBancariaId! };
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
    origenes: origenesElegidos(edicion, origenes).map(({ esRecibo, id, centavos }) => ({
      ...(esRecibo ? { cobroId: id } : { abonoId: id }),
      monto: centavosATexto(centavos),
    })),
    ...(bancosActivo ? datosDelBanco(edicion) : {}),
  };
}

export const operacionDeDevolucion = (solicitud: SolicitudDeDevolucion): OperacionDeDevolucion => ({
  clienteId: solicitud.clienteId,
  fecha: solicitud.fecha,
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
  { pideSegundaPersona }: { pideSegundaPersona: boolean },
): string {
  const total = solicitud.origenes.reduce((suma, { monto }) => suma + centavosDe(monto), 0);
  const lineas = [`Se le devuelven ${formatearMonto(centavosATexto(total))} a ${cliente}.`];
  if (solicitud.medio === 'cheque') lineas.push('Se emite un cheque en Bancos.');
  else if (solicitud.medio === 'nota_de_debito') lineas.push('Se anota una nota de débito en Bancos.');
  else lineas.push('No se crea ningún movimiento en Bancos: entregue el dinero usted.');
  if (pideSegundaPersona) lineas.push('Sale de un cobro directo: otra persona debe autorizarlo.');
  return lineas.join(' ');
}
