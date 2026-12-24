import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeLabor } from '../../servicios/labores.api';

/** Los jornales se cuentan de medio en medio; el tope es el del servidor (10,000 jornales). */
const MAXIMO_DE_MEDIOS = 20000;

/** Un trabajador del detalle mientras se escribe: lo elegido del catálogo y sus jornales. */
export interface TrabajadorEnEdicion {
  clave: number;
  jornaleroId: string | null;
  jornales: string;
}

/** Lo que muestra el formulario de registrar una labor. */
export interface EdicionDeLabor {
  cicloId: string | null;
  parcelaId: string | null;
  fecha: string;
  tipoDeLaborId: string | null;
  jornales: string;
  /** Solo cuando no hay detalle por trabajador. */
  jornalesConIgss: string;
  conDetalle: boolean;
  trabajadores: TrabajadorEnEdicion[];
  tarifa: string | number;
  activoFijoId: string | null;
  horasDeMaquina: string | number;
  areaTrabajadaM2: string | number;
  observaciones: string;
}

/** Una labor nueva en la fecha dada y, si ya se sabe, en el ciclo dado. */
export const laborNueva = (fecha: string, cicloId: string | null = null): EdicionDeLabor => ({
  cicloId,
  parcelaId: null,
  fecha,
  tipoDeLaborId: null,
  jornales: '0',
  jornalesConIgss: '0',
  conDetalle: false,
  trabajadores: [],
  tarifa: '',
  activoFijoId: null,
  horasDeMaquina: '',
  areaTrabajadaM2: '',
  observaciones: '',
});

/** «Otra igual»: conserva el ciclo, la parcela, la fecha y el tipo de labor; lo demás vuelve a empezar. */
export const otraIgual = (anterior: EdicionDeLabor): EdicionDeLabor => ({
  ...laborNueva(anterior.fecha, anterior.cicloId),
  parcelaId: anterior.parcelaId,
  tipoDeLaborId: anterior.tipoDeLaborId,
});

/** Los medios jornales de un texto (`"2.5"` son 5); lo que no es número o es negativo cuenta como cero. */
export function mediosDeTexto(texto: string | number): number {
  const valor = Math.round(Number(textoDeEdicion(texto)) * 2);
  return Number.isFinite(valor) && valor > 0 ? Math.min(valor, MAXIMO_DE_MEDIOS) : 0;
}

/** Los medios como texto corto: `5` → `"2.5"`, `4` → `"2"`. */
export const textoDeMedios = (medios: number): string => String(medios / 2);

/** Sube o baja de medio en medio, sin bajar de cero ni pasar del tope. */
export function sumarMedio(valor: string | number, cambio: 1 | -1): string {
  return textoDeMedios(Math.min(Math.max(mediosDeTexto(valor) + cambio, 0), MAXIMO_DE_MEDIOS));
}

/** Los jornales de la labor: la suma del detalle si lo hay, y si no, lo escrito. */
export const jornalesDeLaLabor = (edicion: EdicionDeLabor): number =>
  edicion.conDetalle
    ? edicion.trabajadores.reduce((suma, { jornales }) => suma + mediosDeTexto(jornales), 0)
    : mediosDeTexto(edicion.jornales);

/** Los jornales de la labor que son de afiliados: del detalle (según el catálogo) o lo escrito. */
export function jornalesConIgssDeLaLabor(edicion: EdicionDeLabor, afiliados: ReadonlySet<string>): number {
  if (!edicion.conDetalle) return Math.min(mediosDeTexto(edicion.jornalesConIgss), jornalesDeLaLabor(edicion));
  return edicion.trabajadores
    .filter(({ jornaleroId }) => jornaleroId !== null && afiliados.has(jornaleroId))
    .reduce((suma, { jornales }) => suma + mediosDeTexto(jornales), 0);
}

/** Los medios en el texto de dos decimales que pide el servidor. */
const aDosDecimales = (medios: number): string => (medios / 2).toFixed(2);

/** El número escrito como texto; vacío es nulo. */
const decimalONulo = (valor: string | number): string | null => {
  const numero = numeroONulo(valor);
  return numero === null ? null : String(numero);
};

/** Lo que se manda al servidor; con detalle, los jornales son los de los trabajadores elegidos. */
export function datosDeLabor(edicion: EdicionDeLabor): DatosDeLabor {
  const trabajadores = edicion.conDetalle
    ? edicion.trabajadores.flatMap(({ jornaleroId, jornales }) =>
        jornaleroId ? [{ jornaleroId, jornales: aDosDecimales(mediosDeTexto(jornales)) }] : [],
      )
    : [];
  const medios = edicion.conDetalle
    ? trabajadores.reduce((suma, { jornales }) => suma + mediosDeTexto(jornales), 0)
    : mediosDeTexto(edicion.jornales);
  return {
    cicloId: edicion.cicloId ?? '',
    parcelaId: edicion.parcelaId,
    fecha: edicion.fecha,
    tipoDeLaborId: edicion.tipoDeLaborId ?? '',
    jornales: aDosDecimales(medios),
    jornalesConIgss: edicion.conDetalle ? null : aDosDecimales(mediosDeTexto(edicion.jornalesConIgss)),
    tarifa: decimalONulo(edicion.tarifa),
    trabajadores,
    activoFijoId: edicion.activoFijoId,
    horasDeMaquina: edicion.activoFijoId ? decimalONulo(edicion.horasDeMaquina) : null,
    areaTrabajadaM2: decimalONulo(edicion.areaTrabajadaM2),
    observaciones: textoONulo(edicion.observaciones),
  };
}

/** Desde la fecha en que se anotan en «El día de la cuadrilla», aquí solo van la máquina y el área. */
export const seAnotanEnElDia = (fecha: string, desde: string | null): boolean => desde !== null && fecha >= desde;

/** La labor sin jornales ni tarifa, conservando lo demás. */
export const sinJornales = (edicion: EdicionDeLabor): EdicionDeLabor => ({
  ...edicion,
  jornales: '0',
  jornalesConIgss: '0',
  conDetalle: false,
  trabajadores: [],
  tarifa: '',
});

/** Lo que falta para poder guardar, en palabras del operador; vacío si ya se puede. */
export function faltaParaGuardar(edicion: EdicionDeLabor): string | null {
  if (!edicion.cicloId) return 'Elija el ciclo.';
  if (!edicion.tipoDeLaborId) return 'Elija la labor.';
  if (edicion.conDetalle && edicion.trabajadores.some(({ jornaleroId }) => !jornaleroId))
    return 'Elija el jornalero de cada renglón o quite el renglón.';
  if (edicion.conDetalle && edicion.trabajadores.some(({ jornales }) => mediosDeTexto(jornales) === 0))
    return 'Cada trabajador lleva al menos medio jornal.';
  return null;
}

/** Un renglón de trabajador nuevo, con un jornal. */
export const trabajadorNuevo = (clave: number): TrabajadorEnEdicion => ({ clave, jornaleroId: null, jornales: '1' });

/** Los jornaleros del detalle que no están afiliados al IGSS (para avisar), sin repetir. */
export function nombresSinIgss(
  trabajadores: TrabajadorEnEdicion[],
  jornaleros: ReadonlyArray<{ id: string; nombre: string; afiliadoIgss: boolean }>,
): string[] {
  const nombres = trabajadores.flatMap(({ jornaleroId }) => {
    const jornalero = jornaleros.find(({ id }) => id === jornaleroId);
    return jornalero && !jornalero.afiliadoIgss ? [jornalero.nombre] : [];
  });
  return [...new Set(nombres)];
}
