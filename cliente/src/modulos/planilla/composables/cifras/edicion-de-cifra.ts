import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { CuerpoDeCifra, EscalonDeSuspension, TablaDeCifra } from '../../servicios/cifras-de-la-ley.api';
import { numeroLimpio } from './tarjetas-de-cifras';

/** Todo lo que alguna de las cifras escribe en su formulario; cada tabla usa solo sus campos. Todo es texto. */
export interface CamposDeCifra {
  clave: string;
  vigenteDesde: string;
  valor: string;
  fuente: string;
  actividad: string;
  circunscripcion: string;
  diario: string;
  mensual: string;
  departamentoCodigo: string;
  fecha: string;
  efecto: string;
  nombre: string;
  medioDia: string;
  aplicaA: string;
}

/** Un escalón de la escala de suspensión tal como se escribe. */
export interface EscalonEditable {
  antiguedadMinimaMeses: string;
  comparacion: string;
  mesesCubiertos: string;
  porcentaje: string;
}

export interface EdicionDeCifra {
  abierta: boolean;
  tabla: TablaDeCifra;
  campos: CamposDeCifra;
  /** Solo la escala de suspensión: una vigencia nueva trae la escala completa. */
  escalones: EscalonEditable[];
}

const VACIOS: CamposDeCifra = {
  clave: '',
  vigenteDesde: '',
  valor: '',
  fuente: '',
  actividad: '',
  circunscripcion: '',
  diario: '',
  mensual: '',
  departamentoCodigo: '',
  fecha: '',
  efecto: 'agrega',
  nombre: '',
  medioDia: 'no',
  aplicaA: 'todos',
};

export const escalonNuevo = (): EscalonEditable => ({
  antiguedadMinimaMeses: '',
  comparacion: 'mayor_o_igual',
  mesesCubiertos: '',
  porcentaje: '',
});

export const cifraCerrada = (): EdicionDeCifra => ({
  abierta: false,
  tabla: 'parametros',
  campos: { ...VACIOS },
  escalones: [],
});

/** Una cifra nueva de `tabla`; la escala parte de un escalón vacío (o de la vigente, si se la copia con `escalonesDesde`). */
export const cifraNueva = (tabla: TablaDeCifra): EdicionDeCifra => ({
  abierta: true,
  tabla,
  campos: { ...VACIOS },
  escalones: tabla === 'suspension' ? [escalonNuevo()] : [],
});

/** Los escalones de la escala que rige, para partir de ella: el operador solo cambia lo que cambió la ley. */
export const escalonesDesde = (vigentes: EscalonDeSuspension[]): EscalonEditable[] =>
  [...vigentes]
    .sort((a, b) => a.antiguedadMinimaMeses - b.antiguedadMinimaMeses)
    .map((e) => ({
      antiguedadMinimaMeses: String(e.antiguedadMinimaMeses),
      comparacion: e.comparacion,
      mesesCubiertos: String(e.mesesCubiertos),
      porcentaje: numeroLimpio(e.porcentaje),
    }));

/** Sin las comas de miles; una coma mal puesta se queda y la rechaza la revisión. */
export const decimalDe = (texto: string): string => sinMiles(texto.trim());

const esDecimal = (texto: string, decimales: number): boolean =>
  new RegExp(`^\\d+(\\.\\d{1,${decimales}})?$`).test(decimalDe(texto));

const esEntero = (texto: string): boolean => /^\d+$/.test(texto.trim());

const FALTA = 'Este dato es obligatorio.';
const decimalMalo = (decimales: number): string =>
  `Escriba un número con hasta ${decimales} decimales, por ejemplo 4.83.`;

type Errores = Record<string, string>;

function erroresDeVigencia(c: CamposDeCifra, campoFecha: 'vigenteDesde' | 'fecha'): Errores {
  const errores: Errores = {};
  if (!c[campoFecha]) errores[campoFecha] = 'Elija la fecha desde la que rige.';
  if (!c.fuente.trim()) errores.fuente = 'Escriba de dónde sale: acuerdo, decreto y artículo.';
  else if (c.fuente.trim().length > 300) errores.fuente = 'La fuente admite hasta 300 caracteres; abrévie.';
  return errores;
}

const MAYOR_QUE_CERO = 'Escriba un monto mayor que cero.';

function erroresDeSalario(c: CamposDeCifra): Errores {
  const errores: Errores = {};
  if (!c.actividad) errores.actividad = FALTA;
  if (!c.circunscripcion) errores.circunscripcion = FALTA;
  if (!esDecimal(c.diario, 2)) errores.diario = decimalMalo(2);
  else if (!esPositivo(c.diario)) errores.diario = MAYOR_QUE_CERO;
  if (!esDecimal(c.mensual, 2)) errores.mensual = decimalMalo(2);
  else if (!esPositivo(c.mensual)) errores.mensual = MAYOR_QUE_CERO;
  return errores;
}

const enRango = (texto: string, minimo: number, maximo: number): boolean =>
  esEntero(texto) && Number(texto) >= minimo && Number(texto) <= maximo;

const esPositivo = (texto: string): boolean => Number(decimalDe(texto)) > 0;

const MESES_CUBIERTOS = 'Escriba de 1 a 120 meses enteros.';
const PORCENTAJE = 'Escriba un porcentaje mayor que 0 y hasta 100.';
const ANTIGUEDAD = 'Escriba de 0 a 1200 meses enteros.';

/** Los problemas de un escalón (mismos rangos que el servidor), por campo `escalones.<n>.<campo>`. */
function erroresDeUnEscalon(e: EscalonEditable, i: number): Errores {
  const errores: Errores = {};
  if (!enRango(e.antiguedadMinimaMeses, 0, 1200)) errores[`escalones.${i}.antiguedadMinimaMeses`] = ANTIGUEDAD;
  if (!enRango(e.mesesCubiertos, 1, 120)) errores[`escalones.${i}.mesesCubiertos`] = MESES_CUBIERTOS;
  const pct = Number(decimalDe(e.porcentaje));
  if (!esDecimal(e.porcentaje, 4) || !(pct > 0 && pct <= 100)) errores[`escalones.${i}.porcentaje`] = PORCENTAJE;
  return errores;
}

/** Los problemas de la escala, y si un escalón repite la antigüedad de otro. */
function erroresDeEscalones(escalones: EscalonEditable[]): Errores {
  const errores: Errores = {};
  if (escalones.length === 0) errores.escalones = 'Agregue al menos un escalón.';
  const vistas = new Set<number>();
  escalones.forEach((e, i) => {
    Object.assign(errores, erroresDeUnEscalon(e, i));
    if (!esEntero(e.antiguedadMinimaMeses)) return;
    const antiguedad = Number(e.antiguedadMinimaMeses);
    if (vistas.has(antiguedad)) errores[`escalones.${i}.antiguedadMinimaMeses`] = 'Repite otro escalón.';
    vistas.add(antiguedad);
  });
  return errores;
}

function erroresDeParametro(c: CamposDeCifra): Errores {
  const errores: Errores = {};
  if (!c.clave) errores.clave = 'Elija la cifra.';
  if (!esDecimal(c.valor, 4)) errores.valor = decimalMalo(4);
  return errores;
}

function erroresDeCircunscripcion(c: CamposDeCifra): Errores {
  const errores: Errores = {};
  if (!c.departamentoCodigo) errores.departamentoCodigo = 'Elija el departamento.';
  if (!c.circunscripcion) errores.circunscripcion = FALTA;
  return errores;
}

const erroresDeAsueto = (c: CamposDeCifra): Errores =>
  c.nombre.trim() ? {} : { nombre: 'Escriba cómo se llama el asueto.' };

const ERRORES_PROPIOS: Record<TablaDeCifra, (edicion: EdicionDeCifra) => Errores> = {
  parametros: (e) => erroresDeParametro(e.campos),
  'salarios-minimos': (e) => erroresDeSalario(e.campos),
  circunscripciones: (e) => erroresDeCircunscripcion(e.campos),
  suspension: (e) => erroresDeEscalones(e.escalones),
  asuetos: (e) => erroresDeAsueto(e.campos),
};

/** Lo que falta o está mal antes de molestar al servidor; vacío si se puede enviar. */
export function erroresDeCifra(edicion: EdicionDeCifra): Errores {
  const campoFecha = edicion.tabla === 'asuetos' ? 'fecha' : 'vigenteDesde';
  return { ...erroresDeVigencia(edicion.campos, campoFecha), ...ERRORES_PROPIOS[edicion.tabla](edicion) };
}

const comunes = (c: CamposDeCifra) => ({ fuente: c.fuente.trim() });

const CUERPOS: Record<Exclude<TablaDeCifra, 'suspension'>, (c: CamposDeCifra) => CuerpoDeCifra> = {
  parametros: (c) => ({ clave: c.clave, vigenteDesde: c.vigenteDesde, valor: decimalDe(c.valor), ...comunes(c) }),
  'salarios-minimos': (c) => ({
    actividad: c.actividad,
    circunscripcion: Number(c.circunscripcion),
    vigenteDesde: c.vigenteDesde,
    diario: decimalDe(c.diario),
    mensual: decimalDe(c.mensual),
    ...comunes(c),
  }),
  circunscripciones: (c) => ({
    departamentoCodigo: c.departamentoCodigo,
    circunscripcion: Number(c.circunscripcion),
    vigenteDesde: c.vigenteDesde,
    ...comunes(c),
  }),
  asuetos: (c) => ({
    fecha: c.fecha,
    efecto: c.efecto,
    nombre: c.nombre.trim(),
    medioDia: c.medioDia === 'si',
    aplicaA: c.aplicaA,
    ...comunes(c),
  }),
};

/** Lo que se envía al servidor: una fila, o un escalón por fila en la escala (la vigencia y la fuente se repiten). */
export function cuerposDeCifra(edicion: EdicionDeCifra): CuerpoDeCifra[] {
  if (edicion.tabla !== 'suspension') return [CUERPOS[edicion.tabla](edicion.campos)];
  const { vigenteDesde, fuente } = edicion.campos;
  return edicion.escalones.map((e) => ({
    antiguedadMinimaMeses: Number(e.antiguedadMinimaMeses),
    comparacion: e.comparacion,
    mesesCubiertos: Number(e.mesesCubiertos),
    porcentaje: decimalDe(e.porcentaje),
    vigenteDesde,
    fuente: fuente.trim(),
  }));
}
