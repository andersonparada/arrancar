import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type {
  AsuetoLaboral,
  CircunscripcionDeDepartamento,
  EscalonDeSuspension,
  FilasDeCifras,
  ParametroLegal,
  SalarioMinimo,
  TablaDeCifra,
} from '../../servicios/cifras-de-la-ley.api';
import {
  ACTIVIDADES,
  APLICA_A_ASUETO,
  CIRCUNSCRIPCIONES,
  EFECTOS_DE_ASUETO,
  etiquetaDeClave,
  nombreDeDepartamento,
  unidadDeClave,
  type UnidadDeCifra,
} from './catalogo-de-cifras';

/** Cómo se escriben fechas y dinero; las pruebas dan los suyos para no depender de la sesión. */
export interface Formateadores {
  fecha: (valor: string) => string;
  monto: (valor: string) => string;
}

export const FORMATEADORES_DE_LA_APP: Formateadores = {
  fecha: (valor) => formatearFecha(valor),
  monto: (valor) => formatearMonto(valor),
};

/** Una cifra lista para mostrar: nombre, valor destacado, y sus datos (vigencia, versión y fuente). */
export interface TarjetaDeCifra {
  id: string;
  titulo: string;
  valor: string;
  /** Texto corto junto al título: «Corrección» cuando no es la primera versión de su vigencia. */
  insignia?: string;
  detalles: DetalleDeRegistro[];
}

/** `"4.8300"` queda `"4.83"`, `"100.0000"` queda `"100"`: los ceros de sobra no dicen nada al operador. */
export function numeroLimpio(valor: string): string {
  return valor.includes('.') ? valor.replace(/0+$/, '').replace(/\.$/, '') : valor;
}

const SUFIJO_DE_UNIDAD: Record<Exclude<UnidadDeCifra, 'dinero'>, string> = {
  porcentaje: ' %',
  horas: ' horas',
  dias: ' días',
  meses: ' meses',
};

/** El valor de un parámetro con su unidad. */
export function valorConUnidad(clave: string, valor: string, formato: Formateadores): string {
  const unidad = unidadDeClave(clave);
  return unidad === 'dinero' ? formato.monto(valor) : `${numeroLimpio(valor)}${SUFIJO_DE_UNIDAD[unidad]}`;
}

const mesesTexto = (meses: number): string => `${meses} ${meses === 1 ? 'mes' : 'meses'}`;

function detallesDe(f: { vigenteDesde: string; version: number; fuente: string }, formato: Formateadores) {
  return [
    { etiqueta: 'Rige desde', valor: formato.fecha(f.vigenteDesde) },
    { etiqueta: 'Versión', valor: String(f.version) },
    { etiqueta: 'Fuente', valor: f.fuente },
  ];
}

const correccion = (version: number): { insignia?: string } => (version > 1 ? { insignia: 'Corrección' } : {});

function deParametro(f: ParametroLegal, formato: Formateadores): TarjetaDeCifra {
  const valor = valorConUnidad(f.clave, f.valor, formato);
  return {
    id: f.id,
    titulo: etiquetaDeClave(f.clave),
    valor,
    ...correccion(f.version),
    detalles: detallesDe(f, formato),
  };
}

function deSalario(f: SalarioMinimo, formato: Formateadores): TarjetaDeCifra {
  return {
    id: f.id,
    titulo: `${ACTIVIDADES[f.actividad] ?? f.actividad}, ${CIRCUNSCRIPCIONES[String(f.circunscripcion)]?.toLowerCase()}`,
    valor: `${formato.monto(f.mensual)} al mes`,
    ...correccion(f.version),
    detalles: [{ etiqueta: 'Por día', valor: formato.monto(f.diario) }, ...detallesDe(f, formato)],
  };
}

function deCircunscripcion(f: CircunscripcionDeDepartamento, formato: Formateadores): TarjetaDeCifra {
  return {
    id: f.id,
    titulo: nombreDeDepartamento(f.departamentoCodigo),
    valor: CIRCUNSCRIPCIONES[String(f.circunscripcion)] ?? String(f.circunscripcion),
    ...correccion(f.version),
    detalles: detallesDe(f, formato),
  };
}

function deEscalon(f: EscalonDeSuspension, formato: Formateadores): TarjetaDeCifra {
  const desde = f.comparacion === 'mayor' ? 'Con más de' : 'Desde';
  return {
    id: f.id,
    titulo: `${desde} ${mesesTexto(f.antiguedadMinimaMeses)} de antigüedad`,
    valor: `${mesesTexto(f.mesesCubiertos)} al ${numeroLimpio(f.porcentaje)} %`,
    ...correccion(f.version),
    detalles: detallesDe(f, formato),
  };
}

function deAsueto(f: AsuetoLaboral, formato: Formateadores): TarjetaDeCifra {
  return {
    id: f.id,
    titulo: f.nombre,
    valor: EFECTOS_DE_ASUETO[f.efecto] ?? f.efecto,
    ...correccion(f.version),
    detalles: [
      { etiqueta: 'Fecha', valor: `${formato.fecha(f.fecha)}${f.medioDia ? ' (medio día)' : ''}` },
      { etiqueta: 'Alcanza a', valor: APLICA_A_ASUETO[f.aplicaA] ?? f.aplicaA },
      { etiqueta: 'Versión', valor: String(f.version) },
      { etiqueta: 'Fuente', valor: f.fuente },
    ],
  };
}

type Conversor<T extends TablaDeCifra> = (fila: FilasDeCifras[T], formato: Formateadores) => TarjetaDeCifra;
const CONVERSORES: { [T in TablaDeCifra]: Conversor<T> } = {
  parametros: deParametro,
  'salarios-minimos': deSalario,
  circunscripciones: deCircunscripcion,
  suspension: deEscalon,
  asuetos: deAsueto,
};

/** Las filas de una tabla como tarjetas, en el orden en que llegan del servidor ya acomodadas por `ordenarFilas`. */
export function tarjetasDe<T extends TablaDeCifra>(
  tabla: T,
  filas: FilasDeCifras[T][],
  formato: Formateadores = FORMATEADORES_DE_LA_APP,
): TarjetaDeCifra[] {
  const conversor = CONVERSORES[tabla] as Conversor<T>;
  return ordenarFilas(tabla, filas).map((fila) => conversor(fila, formato));
}

type FilaCualquiera = FilasDeCifras[TablaDeCifra];

const fechaDe = (f: FilaCualquiera): string => ('fecha' in f ? f.fecha : f.vigenteDesde);

/** Nombre por el que se ordena una fila dentro de su tabla (cifras por nombre, escala por antigüedad). */
function nombreDeOrden(tabla: TablaDeCifra, f: FilaCualquiera): string {
  if ('clave' in f) return etiquetaDeClave(f.clave);
  if ('actividad' in f) return `${ACTIVIDADES[f.actividad] ?? ''}${f.circunscripcion}`;
  if ('departamentoCodigo' in f) return nombreDeDepartamento(f.departamentoCodigo);
  if ('antiguedadMinimaMeses' in f) return String(f.antiguedadMinimaMeses).padStart(5, '0');
  return tabla === 'asuetos' ? (f as AsuetoLaboral).nombre : '';
}

/**
 * Primero lo más reciente (vigencia nueva arriba) y, dentro de la misma vigencia, por nombre y de la versión mayor a la
 * menor: así el operador ve primero lo que acaba de cargar.
 */
export function ordenarFilas<T extends TablaDeCifra>(tabla: T, filas: FilasDeCifras[T][]): FilasDeCifras[T][] {
  return [...filas].sort((a, b) => {
    const porFecha = fechaDe(b).localeCompare(fechaDe(a));
    if (porFecha !== 0) return porFecha;
    const porNombre = nombreDeOrden(tabla, a).localeCompare(nombreDeOrden(tabla, b), 'es');
    return porNombre !== 0 ? porNombre : b.version - a.version;
  });
}
