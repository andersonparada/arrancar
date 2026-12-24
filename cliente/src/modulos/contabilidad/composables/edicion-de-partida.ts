import { centavosDeMonto, errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDePartida, LineaAEnviar, Partida, TipoDePartida } from '../servicios/partidas.api';

/** Una línea mientras se escribe: los montos son texto, como los entrega el campo. */
export interface LineaEnFormulario {
  /** Identifica la fila en pantalla (no viaja al servidor). */
  clave: string;
  cuentaId: string | null;
  debe: string;
  haber: string;
  descripcion: string;
  terceroId: string | null;
  /** Se conservan al editar un borrador aunque la pantalla no los pida. */
  localidadId: string | null;
  departamentoId: string | null;
}

export interface PartidaEnFormulario {
  tipo: TipoDePartida;
  fecha: string;
  periodo13: boolean;
  glosa: string;
  referenciaDeRespaldo: string;
  lineas: LineaEnFormulario[];
}

export interface Totales {
  /** En centavos, para sumar sin errores de redondeo. */
  debe: number;
  haber: number;
  /** Algún monto está mal escrito: con él no hay sumas ni cuadre que mostrar. */
  porRevisar?: true;
}

const LINEAS_AL_EMPEZAR = 2;

let contador = 0;
const claveNueva = (): string => `linea-${++contador}`;

/**
 * Los centavos de lo escrito en un campo de monto, para sumar. Lo que no se puede leer tal como está (negativo, tercer
 * decimal) no suma: se marca bajo el campo y `montoMalEscrito` no deja guardar.
 */
export function centavosDe(texto: string | number | null | undefined): number {
  return centavosDeMonto(texto) ?? 0;
}

/** Centavos como texto con dos decimales, el formato que acepta la API: `150050` pasa a `1500.50`. */
export function textoDeCentavos(centavos: number): string {
  return (centavos / 100).toFixed(2);
}

export function lineaVacia(): LineaEnFormulario {
  return {
    clave: claveNueva(),
    cuentaId: null,
    debe: '',
    haber: '',
    descripcion: '',
    terceroId: null,
    localidadId: null,
    departamentoId: null,
  };
}

/** Una partida nueva: diario, con la fecha de hoy y dos líneas para empezar. */
export function partidaNueva(hoy: string): PartidaEnFormulario {
  return {
    tipo: 'diario',
    fecha: hoy,
    periodo13: false,
    glosa: '',
    referenciaDeRespaldo: '',
    lineas: Array.from({ length: LINEAS_AL_EMPEZAR }, lineaVacia),
  };
}

/** El borrador guardado, listo para editarse. */
export function formularioDePartida(partida: Partida): PartidaEnFormulario {
  return {
    tipo: partida.tipo,
    fecha: partida.fecha,
    periodo13: partida.mes === 13,
    glosa: partida.glosa,
    referenciaDeRespaldo: textoDeEdicion(partida.referenciaDeRespaldo),
    lineas: partida.lineas.map((linea) => ({
      clave: claveNueva(),
      cuentaId: linea.cuentaId,
      debe: centavosDe(linea.debe) ? linea.debe : '',
      haber: centavosDe(linea.haber) ? linea.haber : '',
      descripcion: textoDeEdicion(linea.descripcion),
      terceroId: linea.terceroId,
      localidadId: linea.localidadId,
      departamentoId: linea.departamentoId,
    })),
  };
}

/** Vacío o cero; lo mal escrito sí es algo escrito, para que su renglón no se omita sin aviso. */
const sinMonto = (texto: string): boolean => centavosDeMonto(texto) === 0;

/** Una línea sin cuenta, sin montos y sin descripción es un renglón en blanco que no se manda. */
export const lineaEnBlanco = (linea: LineaEnFormulario): boolean =>
  !linea.cuentaId && sinMonto(linea.debe) && sinMonto(linea.haber) && !linea.descripcion.trim();

const errorDeLaLinea = (linea: LineaEnFormulario, numero: number): string | null => {
  const debe = errorDeMonto(linea.debe);
  if (debe) return `Revise el Debe de la línea ${numero}. ${debe}`;
  const haber = errorDeMonto(linea.haber);
  return haber ? `Revise el Haber de la línea ${numero}. ${haber}` : null;
};

/** El primer monto que no se puede guardar tal como está escrito, o `null`. */
export function montoMalEscrito(lineas: LineaEnFormulario[]): string | null {
  return lineas.reduce<string | null>((aviso, linea, indice) => aviso ?? errorDeLaLinea(linea, indice + 1), null);
}

function lineaParaLaApi(linea: LineaEnFormulario): LineaAEnviar {
  return {
    cuentaId: linea.cuentaId ?? '',
    debe: textoDeCentavos(centavosDe(linea.debe)),
    haber: textoDeCentavos(centavosDe(linea.haber)),
    descripcion: textoONulo(linea.descripcion),
    terceroId: linea.terceroId,
    localidadId: linea.localidadId,
    departamentoId: linea.departamentoId,
  };
}

/** Lo que se envía: sin los renglones en blanco y con los montos a dos decimales. */
export function datosDePartida(formulario: PartidaEnFormulario): DatosDePartida {
  return {
    tipo: formulario.tipo,
    fecha: formulario.fecha,
    periodo13: formulario.periodo13 && admitePeriodo13(formulario.tipo, formulario.fecha),
    glosa: formulario.glosa.trim(),
    referenciaDeRespaldo: textoONulo(formulario.referenciaDeRespaldo),
    lineas: formulario.lineas.filter((linea) => !lineaEnBlanco(linea)).map(lineaParaLaApi),
  };
}

export function totalesDe(lineas: LineaEnFormulario[]): Totales {
  const suma = lineas.reduce(
    (suma, linea) => ({ debe: suma.debe + centavosDe(linea.debe), haber: suma.haber + centavosDe(linea.haber) }),
    { debe: 0, haber: 0 },
  );
  return montoMalEscrito(lineas) ? { ...suma, porRevisar: true } : suma;
}

/** La partida cuadra cuando lo que se debe es igual a lo que se abona y no es cero. */
export const cuadra = ({ debe, haber, porRevisar }: Totales): boolean => !porRevisar && debe > 0 && debe === haber;

/** Lo que falta para cuadrar, y de qué lado: `debe` si falta cargar, `haber` si falta abonar. */
export function faltaParaCuadrar(totales: Totales): { lado: 'debe' | 'haber'; centavos: number } | null {
  const { debe, haber, porRevisar } = totales;
  if (porRevisar || debe === haber) return null;
  return debe > haber ? { lado: 'haber', centavos: debe - haber } : { lado: 'debe', centavos: haber - debe };
}

/** Una línea nueva que ya trae lo que falta para cuadrar (un clic menos al terminar de escribir). */
export function lineaQueCuadra(lineas: LineaEnFormulario[]): LineaEnFormulario {
  const falta = faltaParaCuadrar(totalesDe(lineas));
  const linea = lineaVacia();
  if (falta) linea[falta.lado] = textoDeCentavos(falta.centavos);
  return linea;
}

/** Escribir en el debe borra el haber de esa línea y al revés: una línea mueve un solo lado. */
export function conMonto(
  linea: LineaEnFormulario,
  lado: 'debe' | 'haber',
  valor: string | number | null | undefined,
): LineaEnFormulario {
  const otro = lado === 'debe' ? 'haber' : 'debe';
  const texto = textoDeEdicion(valor);
  return { ...linea, [lado]: texto, [otro]: texto.trim() ? '' : linea[otro] };
}

/** La fecha en que puede ir al período 13 de cierre: solo el 31 de diciembre. */
export const esFinDeAnio = (fecha: string): boolean => fecha.slice(5) === '12-31';

const TIPOS_DEL_PERIODO_13: TipoDePartida[] = ['ajuste', 'cierre', 'correccion'];

/** El período 13 solo se ofrece el 31 de diciembre y para los tipos que el servidor acepta ahí. */
export const admitePeriodo13 = (tipo: TipoDePartida, fecha: string): boolean =>
  esFinDeAnio(fecha) && TIPOS_DEL_PERIODO_13.includes(tipo);

/** Cuántas líneas con datos tiene el formulario (para el resumen de confirmación). */
export const lineasConDatos = (formulario: PartidaEnFormulario): number =>
  formulario.lineas.filter((linea) => !lineaEnBlanco(linea)).length;

/** La fecha de hoy como `AAAA-MM-DD` en la hora local del dispositivo. */
export function hoyEnTexto(ahora: Date = new Date()): string {
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${String(ahora.getDate()).padStart(2, '0')}`;
}
