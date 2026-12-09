import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { copiaDelFormato } from './ajustes-de-formato';
import { leerCampo } from './campos-del-formato';
import { PIXELES_POR_MM } from './estilos-de-impresion-de-cheque';
import { aUnDecimal, limitesDeLaPosicion, toparEn } from './limites-del-papel';

/** Lo que mueven las flechas, el arrastre y el ancho: medio milímetro. */
export const PASO_FINO_MM = 0.5;
/** Lo que mueve una flecha con `Mayús` o con el interruptor «Pasos de 5 mm» del celular. */
export const PASO_GRANDE_MM = 5;
export const ANCHO_MINIMO_MM = 1;
/** Mantener apretado en el celular: espera antes de repetir y cada cuánto repite (milisegundos). */
export const ESPERA_DE_REPETICION_MS = 400;
export const INTERVALO_DE_REPETICION_MS = 150;

export type MedidaDelCampo = 'xMm' | 'yMm' | 'anchoMm' | 'tamanoPt';

type Objeto = Record<string, unknown>;

export interface PuntoEnMm {
  xMm: number;
  yMm: number;
}

/** Redondea a múltiplos de 0,5 mm. */
export const redondearAMedioMm = (mm: number): number => Math.round(mm * 2) / 2;

/** Los píxeles de pantalla que recorrió el puntero, en milímetros del papel (sin redondear). */
export const pixelesAMm = (pixeles: number, escala: number): number => pixeles / (PIXELES_POR_MM * escala);

/** Una copia del formato con esas medidas puestas en el campo; si el campo no existe, el mismo formato. */
function conCampoCambiado(
  formato: FormatoDeCheque,
  clave: string,
  cambios: Partial<Record<MedidaDelCampo, number>>,
): FormatoDeCheque {
  if (!leerCampo(formato, clave)) return formato;
  const copia = copiaDelFormato(formato);
  const campo = clave.split('.').reduce<Objeto>((actual, parte) => actual[parte] as Objeto, copia as unknown as Objeto);
  Object.assign(campo, cambios);
  return copia;
}

/** Pone la posición, ya topada en los bordes del papel (con el desplazamiento) y a un decimal. */
export function ponerPosicion(formato: FormatoDeCheque, clave: string, destino: PuntoEnMm): FormatoDeCheque {
  const limites = limitesDeLaPosicion(formato, clave);
  if (!limites) return formato;
  return conCampoCambiado(formato, clave, {
    xMm: toparEn(aUnDecimal(destino.xMm), limites.xMin, limites.xMax),
    yMm: toparEn(aUnDecimal(destino.yMm), limites.yMin, limites.yMax),
  });
}

/** Mueve el campo `dxMm` y `dyMm` desde donde está (flechas y cruz del celular) y lo detiene en el borde. */
export function moverCampo(formato: FormatoDeCheque, clave: string, mover: { dxMm: number; dyMm: number }) {
  const campo = leerCampo(formato, clave);
  if (!campo) return formato;
  return ponerPosicion(formato, clave, { xMm: campo.xMm + mover.dxMm, yMm: campo.yMm + mover.dyMm });
}

/**
 * La posición durante un arrastre: de dónde salió el campo más lo que recorrió el puntero (en píxeles) dividido entre
 * `PIXELES_POR_MM × escala`, con el recorrido redondeado a 0,5 mm (la medida de origen no se toca) y topado en el papel. Se calcula siempre desde el formato del inicio
 * del arrastre, así `Esc` solo tiene que volver a él.
 */
export function arrastrarCampo(
  inicio: { formato: FormatoDeCheque; clave: string; origen: PuntoEnMm },
  recorridoPx: { x: number; y: number },
  escala: number,
): FormatoDeCheque {
  const destino = {
    xMm: inicio.origen.xMm + redondearAMedioMm(pixelesAMm(recorridoPx.x, escala)),
    yMm: inicio.origen.yMm + redondearAMedioMm(pixelesAMm(recorridoPx.y, escala)),
  };
  return ponerPosicion(inicio.formato, inicio.clave, destino);
}

/** Cambia el ancho `dMm` (el tirador y `Alt`+←/→): mínimo 1 mm y sin salirse del borde derecho. */
export function cambiarAncho(formato: FormatoDeCheque, clave: string, dMm: number): FormatoDeCheque {
  const campo = leerCampo(formato, clave);
  if (!campo) return formato;
  const maximo = formato.papel.anchoMm - formato.desplazamiento.xMm - campo.xMm;
  const ancho = Math.max(ANCHO_MINIMO_MM, Math.min(Math.floor(maximo * 10) / 10, aUnDecimal(campo.anchoMm + dMm)));
  return conCampoCambiado(formato, clave, { anchoMm: ancho });
}

/** El ancho durante el arrastre del tirador: el recorrido horizontal, redondeado a 0,5 mm, sumado al ancho del inicio. */
export function arrastrarAncho(
  inicio: { formato: FormatoDeCheque; clave: string },
  recorridoPx: number,
  escala: number,
): FormatoDeCheque {
  return cambiarAncho(inicio.formato, inicio.clave, redondearAMedioMm(pixelesAMm(recorridoPx, escala)));
}

/**
 * Una medida escrita en el panel: se redondea a un decimal y **no** se topa, para que el campo se marque fuera del
 * papel y el servidor lo rechace. Un valor que no es número deja el formato igual.
 */
export function ponerMedida(
  formato: FormatoDeCheque,
  clave: string,
  cambio: { medida: MedidaDelCampo; valor: number },
): FormatoDeCheque {
  if (!Number.isFinite(cambio.valor)) return formato;
  return conCampoCambiado(formato, clave, { [cambio.medida]: aUnDecimal(cambio.valor) });
}

/** El valor de una medida del campo; `undefined` si el campo no existe o la letra es la del formato. */
export const medidaDelCampo = (formato: FormatoDeCheque, clave: string, medida: MedidaDelCampo): number | undefined =>
  leerCampo(formato, clave)?.[medida];

/**
 * «Usar el de la base» (o el de la cuenta): la medida vuelve al valor de la capa de abajo, es decir, ese ajuste se quita.
 * Si abajo la letra es la del formato, el campo deja de tener letra propia.
 */
export function usarMedidaDeAbajo(
  formato: FormatoDeCheque,
  deAbajo: FormatoDeCheque,
  que: { clave: string; medida: MedidaDelCampo },
): FormatoDeCheque {
  const valor = medidaDelCampo(deAbajo, que.clave, que.medida);
  if (valor !== undefined) return conCampoCambiado(formato, que.clave, { [que.medida]: valor });
  if (medidaDelCampo(formato, que.clave, que.medida) === undefined) return formato;
  const copia = copiaDelFormato(formato);
  delete (leerCampo(copia, que.clave) as unknown as Objeto)[que.medida];
  return copia;
}

/** Lo que lee el lector de pantalla tras mover un campo: «Beneficiario: 25.5 mm desde la izquierda, 24 mm desde arriba». */
export function anuncioDeMovimiento(etiqueta: string, formato: FormatoDeCheque, clave: string): string {
  const campo = leerCampo(formato, clave);
  if (!campo) return `${etiqueta}: no se imprime`;
  return `${etiqueta}: ${aUnDecimal(campo.xMm)} mm desde la izquierda, ${aUnDecimal(campo.yMm)} mm desde arriba`;
}
