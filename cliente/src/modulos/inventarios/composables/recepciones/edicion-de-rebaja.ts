import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { FleteDeLaNota, RenglonDeSaldo, SobreDeLaNota } from '../../servicios/notas.api';
import type { DatosDeRebaja, LineaPorRecibir } from '../../servicios/recepciones.api';
import { errorDelMontoDeNota } from './monto-de-la-nota';

export type OrigenDeRebaja = SobreDeLaNota['tipo'];

export interface EdicionDeRebaja {
  abierta: boolean;
  nota: string;
  lineaId: string;
  /** Lo que la nota todavía puede rebajar. */
  pendiente: string;
  fecha: string;
  monto: string;
  base: 'valor' | 'cantidad';
  observaciones: string;
  /** Qué rebaja la nota, y entre cuáles se puede elegir. */
  origen: OrigenDeRebaja;
  origenes: OrigenDeRebaja[];
  saldos: RenglonDeSaldo[];
  elegidos: string[];
  fletes: FleteDeLaNota[];
  fleteId: string;
}

/** Lo que la nota puede rebajar, según lo que dijo el servidor. */
export interface DestinosDeRebaja {
  origenes: OrigenDeRebaja[];
  saldos?: RenglonDeSaldo[];
  fletes?: FleteDeLaNota[];
}

export const fleteElegido = (edicion: EdicionDeRebaja): FleteDeLaNota | undefined =>
  edicion.fletes.find((flete) => flete.lineaId === edicion.fleteId);

/** Elegir un flete propone la parte de la nota que le toca. */
export function conFlete(edicion: EdicionDeRebaja, fleteId: string): EdicionDeRebaja {
  const flete = edicion.fletes.find((candidato) => candidato.lineaId === fleteId);
  return { ...edicion, fleteId, monto: flete?.propuesta ?? edicion.monto };
}

export function rebajaNueva(nota: LineaPorRecibir, hoy: string, destinos: DestinosDeRebaja): EdicionDeRebaja {
  const { origenes, saldos = [], fletes = [] } = destinos;
  const edicion: EdicionDeRebaja = {
    ...{ abierta: true, nota: `${nota.documento} · línea ${nota.numeroDeLinea}`, lineaId: nota.lineaId },
    ...{ pendiente: nota.pendiente, fecha: hoy, monto: nota.pendiente, base: 'valor' as const },
    ...{ observaciones: '', origen: origenes[0] ?? 'recepciones', origenes, saldos, elegidos: [] },
    ...{ fletes, fleteId: '' },
  };
  return fletes[0] ? conFlete(edicion, fletes[0].lineaId) : edicion;
}

function sobreDe(edicion: EdicionDeRebaja): SobreDeLaNota {
  if (edicion.origen === 'saldos_iniciales') return { tipo: edicion.origen, movimientoIds: edicion.elegidos };
  if (edicion.origen === 'costo_adicional') return { tipo: edicion.origen, lineaId: edicion.fleteId };
  return { tipo: edicion.origen };
}

export const datosDeRebaja = (edicion: EdicionDeRebaja): DatosDeRebaja => ({
  fecha: edicion.fecha,
  lineaId: edicion.lineaId,
  monto: String(edicion.monto).trim(),
  base: edicion.base,
  observaciones: textoONulo(edicion.observaciones),
  sobre: sobreDe(edicion),
});

/** El tope: lo pendiente de la nota y, en un flete, además lo que queda repartido de él. */
function topeDeLaRebaja(edicion: EdicionDeRebaja): string {
  const flete = edicion.origen === 'costo_adicional' ? fleteElegido(edicion) : undefined;
  return flete && Number(flete.neto) < Number(edicion.pendiente) ? flete.neto : edicion.pendiente;
}

export function erroresDeRebaja(edicion: EdicionDeRebaja): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la rebaja.';
  const monto = errorDelMontoDeNota(edicion.monto, topeDeLaRebaja(edicion));
  if (monto) errores.monto = monto;
  if (edicion.origen === 'saldos_iniciales' && !edicion.elegidos.length) {
    errores.saldos = 'Marque al menos un renglón del saldo inicial.';
  }
  return errores;
}

const COMO = { valor: 'según lo que costó cada entrada', cantidad: 'según la cantidad de cada entrada' };
const CIERRE =
  'No mueve existencias: baja el valor del inventario y lo que ya salió va a resultados. Si el mes sigue abierto, podrá anularla con un motivo.';

export function resumenDeRebaja(edicion: EdicionDeRebaja): string {
  const monto = formatearMonto(edicion.monto);
  if (edicion.origen === 'costo_adicional') {
    return `Se rebajará ${monto} del flete, repartido entre las mismas entradas que lo recibieron. ${CIERRE}`;
  }
  const deDonde = edicion.origen === 'saldos_iniciales' ? 'del saldo inicial' : 'de la factura';
  return `Se rebajará ${monto} del costo de la mercadería ${deDonde}, repartido ${COMO[edicion.base]}. ${CIERRE}`;
}

export const TEXTOS_DE_BASE: Record<EdicionDeRebaja['base'], { titulo: string; ayuda: string }> = {
  valor: { titulo: 'Según el valor', ayuda: 'Cada entrada recibe una parte proporcional a lo que costó.' },
  cantidad: { titulo: 'Según la cantidad', ayuda: 'Cada entrada recibe una parte proporcional a lo que entró.' },
};

export const TEXTOS_DE_ORIGEN: Record<OrigenDeRebaja, string> = {
  recepciones: 'La mercadería recibida aquí',
  saldos_iniciales: 'La mercadería del saldo inicial',
  costo_adicional: 'El flete u otro costo adicional',
};
