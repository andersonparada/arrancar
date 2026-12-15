import type { FilasDeCifras, TablaDeCifra } from '../../servicios/cifras-de-la-ley.api';
import {
  ACTIVIDADES,
  APLICA_A_ASUETO,
  CIRCUNSCRIPCIONES,
  EFECTOS_DE_ASUETO,
  etiquetaDeClave,
  nombreDeDepartamento,
} from './catalogo-de-cifras';
import { decimalDe, type CamposDeCifra, type EdicionDeCifra } from './edicion-de-cifra';
import { tarjetasDe, valorConUnidad, type Formateadores } from './tarjetas-de-cifras';

/** Lo que el servidor ya tiene de la tabla: lo que rige hoy y todo el historial. */
export interface ContextoDeAlta<T extends TablaDeCifra = TablaDeCifra> {
  hoy: FilasDeCifras[T][];
  historial: FilasDeCifras[T][];
}

type Fila = FilasDeCifras[TablaDeCifra];

/** ¿Es la misma cifra (misma clave, misma actividad y circunscripción, mismo departamento o misma fecha)? */
function esLaMisma(tabla: TablaDeCifra, c: CamposDeCifra, fila: Fila): boolean {
  if ('clave' in fila) return fila.clave === c.clave;
  if ('actividad' in fila) return fila.actividad === c.actividad && String(fila.circunscripcion) === c.circunscripcion;
  if ('departamentoCodigo' in fila && tabla === 'circunscripciones')
    return fila.departamentoCodigo === c.departamentoCodigo;
  if ('fecha' in fila) return fila.fecha === c.fecha;
  return false;
}

/** Cómo se llama la cifra que se está cargando, para la confirmación. */
function nombreDeLaCifra({ tabla, campos: c }: EdicionDeCifra): string {
  if (tabla === 'parametros') return etiquetaDeClave(c.clave);
  if (tabla === 'salarios-minimos') {
    return `Salario mínimo de ${ACTIVIDADES[c.actividad]?.toLowerCase()}, ${CIRCUNSCRIPCIONES[c.circunscripcion]?.toLowerCase()}`;
  }
  if (tabla === 'circunscripciones') return `Circunscripción de ${nombreDeDepartamento(c.departamentoCodigo)}`;
  return `${EFECTOS_DE_ASUETO[c.efecto] ?? ''}: ${c.nombre.trim()}`;
}

/** El valor que se carga, tal como se leerá en la lista. */
function valorDeLaCifra({ tabla, campos: c }: EdicionDeCifra, formato: Formateadores): string {
  if (tabla === 'parametros') return valorConUnidad(c.clave, decimalDe(c.valor), formato);
  if (tabla === 'salarios-minimos') {
    return `${formato.monto(decimalDe(c.mensual))} al mes (${formato.monto(decimalDe(c.diario))} por día)`;
  }
  if (tabla === 'circunscripciones') return CIRCUNSCRIPCIONES[c.circunscripcion] ?? c.circunscripcion;
  return `${APLICA_A_ASUETO[c.aplicaA] ?? ''}${c.medioDia === 'si' ? ', medio día' : ''}`;
}

/**
 * Lo que rige hoy para la misma cifra, en palabras, para que soporte compare antes de cargar; `null` si es la primera
 * vez que se carga o si la tabla es un conjunto (la escala).
 */
export function queRigeHoy(edicion: EdicionDeCifra, contexto: ContextoDeAlta, formato: Formateadores): string | null {
  if (edicion.tabla === 'suspension' || edicion.tabla === 'asuetos') return null;
  const fila = contexto.hoy.find((f) => esLaMisma(edicion.tabla, edicion.campos, f));
  if (!fila) return null;
  const tarjeta = tarjetasDe(edicion.tabla, [fila] as never, formato)[0];
  return tarjeta ? `Hoy rige: ${tarjeta.valor}, desde ${formato.fecha(vigenciaDe(fila))}.` : null;
}

const vigenciaDe = (fila: Fila): string => ('fecha' in fila ? fila.fecha : fila.vigenteDesde);

/**
 * Si ya hay una cifra igual con la misma vigencia: la nueva no la reemplaza en silencio, la corrige (versión mayor).
 * Soporte debe saberlo antes de confirmar.
 */
export function avisoDeCorreccion(edicion: EdicionDeCifra, contexto: ContextoDeAlta): string | null {
  const { tabla, campos: c } = edicion;
  if (tabla === 'suspension') {
    const hay = contexto.historial.some((f) => 'vigenteDesde' in f && f.vigenteDesde === c.vigenteDesde);
    return hay ? 'Ya hay una escala con esa vigencia: los escalones que repita se guardan como corrección.' : null;
  }
  const iguales = contexto.historial.filter(
    (f) => esLaMisma(tabla, c, f) && vigenciaDe(f) === (tabla === 'asuetos' ? c.fecha : c.vigenteDesde),
  );
  if (iguales.length === 0) return null;
  const mayor = Math.max(...iguales.map((f) => f.version));
  return `Ya existe esta cifra con esa misma vigencia (versión ${mayor}). La nueva la corrige y pasa a regir; la anterior queda en el historial.`;
}

/** Las líneas de la confirmación: qué se va a cargar y qué consecuencias tiene. */
export function resumenDeAlta(edicion: EdicionDeCifra, contexto: ContextoDeAlta, formato: Formateadores): string[] {
  const { campos: c, escalones } = edicion;
  const desde = edicion.tabla === 'asuetos' ? c.fecha : c.vigenteDesde;
  const lineas =
    edicion.tabla === 'suspension'
      ? [`Escala de suspensión sin IGSS con ${escalones.length} escalón(es), desde ${formato.fecha(desde)}.`]
      : [`${nombreDeLaCifra(edicion)}: ${valorDeLaCifra(edicion, formato)}.`, `Rige desde ${formato.fecha(desde)}.`];
  const rige = queRigeHoy(edicion, contexto, formato);
  const correccion = avisoDeCorreccion(edicion, contexto);
  return [
    ...lineas,
    ...(rige ? [rige] : []),
    ...(correccion ? [correccion] : []),
    'Aplica a todas las cuentas de la instalación. Una cifra cargada no se borra: se corrige con otra.',
  ];
}
