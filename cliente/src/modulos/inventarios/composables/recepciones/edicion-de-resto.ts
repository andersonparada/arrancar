import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import type { CausaDeRestoSuelta, DatosDeResto, LineaCompensable, OpcionesDeLaLinea } from '../../servicios/restos.api';
import { esMontoValido } from '../compartido/cantidades';
import { faltaElMotivo } from '../compartido/motivo';

/** El resto mientras se escribe: con nota (`compensables`) o sin ella (`causas`). */
export interface EdicionDeResto {
  abierta: boolean;
  /** «A-1 · línea 2», la línea desde la que se abrió. */
  titulo: string;
  /** La línea cuyo resto se descarta; con nota es la de la factura elegida. */
  lineaId: string;
  /** La línea de la nota de crédito; nula sin nota. */
  lineaDeNotaId: string | null;
  compensables: LineaCompensable[];
  causas: CausaDeRestoSuelta[];
  causa: CausaDeRestoSuelta | '';
  maximo: string;
  monto: string;
  motivo: string;
  /** Hay entradas entre las que repartir el resto como costo. */
  puedeSerCosto: boolean;
}

export const restoVacio = (): EdicionDeResto => ({
  ...{ abierta: false, titulo: '', lineaId: '', lineaDeNotaId: null, compensables: [], causas: [] },
  ...{ causa: '', maximo: '0', monto: '', motivo: '', puedeSerCosto: false },
});

const tituloDe = (linea: LineaPorRecibir): string => `${linea.documento} · línea ${linea.numeroDeLinea}`;

type RestoSuelto = NonNullable<OpcionesDeLaLinea['resto']>;

const SIN_RESTO: RestoSuelto = { causas: [], propuesta: 'ninguna', monto: '' };

/** El resto sin nota: la causa de la empresa ya marcada (con `ninguna`, sin marcar) y lo que falta como monto. */
export function restoSinNota(linea: LineaPorRecibir, opciones: OpcionesDeLaLinea): EdicionDeResto {
  const { causas, propuesta, monto } = opciones.resto ?? SIN_RESTO;
  return {
    ...restoVacio(),
    ...{ abierta: true, titulo: tituloDe(linea), lineaId: linea.lineaId, puedeSerCosto: opciones.conEntradas },
    ...{ causas, causa: propuesta === 'ninguna' ? '' : propuesta, maximo: monto, monto },
  };
}

/** Lo que la nota cubre de una línea de la factura, con lo más que puede cubrir como monto. */
export function elegirCompensada(edicion: EdicionDeResto, lineaId: string): EdicionDeResto {
  const linea = edicion.compensables.find((candidata) => candidata.lineaId === lineaId);
  if (!linea) return edicion;
  return { ...edicion, lineaId, maximo: linea.propuesta, monto: linea.propuesta };
}

export function restoConNota(nota: LineaPorRecibir, { compensables }: OpcionesDeLaLinea): EdicionDeResto {
  const base = { ...restoVacio(), abierta: true, titulo: tituloDe(nota), lineaDeNotaId: nota.lineaId, compensables };
  return elegirCompensada(base, compensables[0]?.lineaId ?? '');
}

export function erroresDeResto(edicion: EdicionDeResto): Record<string, string> {
  const errores: Record<string, string> = { ...faltaElMotivo(edicion) };
  if (!edicion.lineaDeNotaId && !edicion.causa) errores.causa = 'Elija por qué no llegará.';
  const monto = String(edicion.monto ?? '').trim();
  const centavos = Math.round(Number(monto) * 100);
  if (!esMontoValido(monto) || centavos <= 0 || centavos > Math.round(Number(edicion.maximo) * 100)) {
    errores.monto = `Escriba un monto mayor que cero y hasta ${formatearMonto(edicion.maximo)}.`;
  }
  return errores;
}

export function datosDeResto(edicion: EdicionDeResto): DatosDeResto {
  const comunes = { monto: String(edicion.monto).trim(), motivo: edicion.motivo.trim() };
  if (!edicion.lineaDeNotaId) return { ...comunes, causa: edicion.causa as CausaDeRestoSuelta };
  return { ...comunes, causa: 'nota_de_credito', lineaCompensadaId: edicion.lineaDeNotaId };
}
