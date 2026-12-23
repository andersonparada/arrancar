import type {
  CausaDeDescarte,
  DatosDeDescarte,
  LineaPorRecibir,
  PreguntaDeCausa,
} from '../../servicios/recepciones.api';
import { faltaElMotivo } from '../compartido/motivo';
import { esNotaDeCredito } from './agrupar-lineas';
import {
  AVISO_DE_COMPRA_ANTERIOR,
  AVISO_DE_COMPRA_EN_SALDOS,
  AVISO_DE_COMPRA_POSTERIOR,
  AVISO_DE_DESCARTE_DE_NOTA,
  AYUDAS_DE_CAUSA,
  CASILLA_DE_SALDO_INICIAL,
  FALTA_LA_CAUSA,
  NOMBRES_DE_CAUSA,
} from './textos-de-descarte';

export interface EdicionDeDescarte {
  abierta: boolean;
  motivo: string;
  /** La de una compra anterior al inicio; vacía mientras no se elija. */
  causa: CausaDeDescarte | '';
  /** La casilla de una compra posterior: viene siempre sin marcar. */
  yaEnSaldos: boolean;
  /** Pasado el plazo la casilla está tras un enlace. */
  enlaceAbierto: boolean;
}

export const descarteVacio = (): EdicionDeDescarte => ({
  abierta: false,
  motivo: '',
  causa: '',
  yaEnSaldos: false,
  enlaceAbierto: false,
});

const esCausa = (valor: string): valor is CausaDeDescarte => valor === 'saldos_iniciales' || valor === 'gasto';

export const esOpcional = (pregunta: PreguntaDeCausa): boolean =>
  pregunta === 'opcional' || pregunta === 'opcional_fuera_de_plazo';

/** Al abrir: la causa de la clave de la empresa ya elegida (con `ninguna`, sin elegir) y la casilla sin marcar. */
export function edicionDeDescarte(pregunta: PreguntaDeCausa, propuesta: string): EdicionDeDescarte {
  const causa = pregunta === 'obligatoria' && esCausa(propuesta) ? propuesta : '';
  return { ...descarteVacio(), abierta: true, causa };
}

export function faltantesDelDescarte(edicion: EdicionDeDescarte, pregunta: PreguntaDeCausa): Record<string, string> {
  const faltaLaCausa = pregunta === 'obligatoria' && !edicion.causa;
  return { ...faltaElMotivo(edicion), ...(faltaLaCausa && { causa: FALTA_LA_CAUSA }) };
}

/** La causa que se manda: la elegida, la de la casilla marcada o ninguna (decide el servidor). */
function causaAEnviar(edicion: EdicionDeDescarte, pregunta: PreguntaDeCausa): CausaDeDescarte | undefined {
  if (pregunta === 'obligatoria') return edicion.causa || undefined;
  return esOpcional(pregunta) && edicion.yaEnSaldos ? 'saldos_iniciales' : undefined;
}

export function datosDelDescarte(edicion: EdicionDeDescarte, pregunta: PreguntaDeCausa): DatosDeDescarte {
  const causa = causaAEnviar(edicion, pregunta);
  return { motivo: edicion.motivo.trim(), ...(causa && { causa }) };
}

/** Qué va a pasar al confirmar. */
export function resumenDelDescarte(linea: LineaPorRecibir, yaEnSaldos: boolean): string {
  if (!linea.esInventario) return AVISO_DE_DESCARTE_DE_NOTA;
  if (linea.anteriorALaFechaDeInicio) return AVISO_DE_COMPRA_ANTERIOR;
  return yaEnSaldos ? AVISO_DE_COMPRA_EN_SALDOS : AVISO_DE_COMPRA_POSTERIOR;
}

export function opcionesDeCausa(linea: Pick<LineaPorRecibir, 'tipoDeDocumento'>) {
  const ayudas = AYUDAS_DE_CAUSA[esNotaDeCredito(linea) ? 'nota' : 'factura'];
  return (['saldos_iniciales', 'gasto'] as const).map((valor) => ({
    valor,
    etiqueta: NOMBRES_DE_CAUSA[valor],
    ayuda: ayudas[valor],
  }));
}

export const casillaDeSaldoInicial = (linea: Pick<LineaPorRecibir, 'tipoDeDocumento'>) =>
  CASILLA_DE_SALDO_INICIAL[esNotaDeCredito(linea) ? 'nota' : 'factura'];
