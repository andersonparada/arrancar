import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeEdicionDePesaje, MetodoDePesaje, Pesaje } from '../../servicios/pesajes.api';
import { pesoEscritoEnKilos, pesoParaMostrar, type UnidadDePeso } from '../animales/conversion-de-peso';
import { hoyEnIso } from '../animales/edicion-de-animal';

/** Lo que se escribe en la ventana de pesar un animal o de corregir un pesaje. */
export interface EdicionDePesaje {
  abierta: boolean;
  /** El pesaje que se corrige; `null` al registrar uno nuevo. */
  id: string | null;
  fecha: string;
  /** Lo escrito, en la unidad de la empresa. */
  peso: string;
  metodo: MetodoDePesaje;
  condicionCorporal: string;
}

export const pesajeCerrado = (): EdicionDePesaje => ({
  abierta: false,
  id: null,
  fecha: hoyEnIso(),
  peso: '',
  metodo: 'bascula',
  condicionCorporal: '',
});

/** Un pesaje nuevo: con la fecha de hoy y la báscula por omisión. */
export const pesajeNuevo = (hoy: string = hoyEnIso()): EdicionDePesaje => ({
  ...pesajeCerrado(),
  abierta: true,
  fecha: hoy,
});

/** Un pesaje ya guardado, con su peso en la unidad en que la empresa lo ve. */
export const pesajeParaCorregir = (pesaje: Pesaje, unidad: UnidadDePeso): EdicionDePesaje => ({
  abierta: true,
  id: pesaje.id,
  fecha: pesaje.fecha,
  peso: String(pesoParaMostrar(Number(pesaje.pesoKg), unidad)),
  metodo: pesaje.metodo,
  condicionCorporal: pesaje.condicionCorporal ?? '',
});

/** Qué corregir en un peso escrito: sin signo y con hasta dos decimales. */
export const errorDePeso = (escrito: string): string | null => errorDeCifra(escrito, 2);

/** Qué corregir en la condición corporal: de 1 a 5, con un decimal; vacía es válida. */
export function errorDeCondicionCorporal(escrito: string): string | null {
  const malEscrito = errorDeCifra(escrito, 1);
  if (malEscrito || !escrito.trim()) return malEscrito;
  const valor = Number(sinMiles(escrito.trim()));
  return valor >= 1 && valor <= 5 ? null : 'La condición corporal va de 1 a 5.';
}

/** Lo que se manda al servidor, con el peso convertido a kilos; `null` si el peso escrito no sirve. */
export function datosDeEdicionDePesaje(edicion: EdicionDePesaje, unidad: UnidadDePeso): DatosDeEdicionDePesaje | null {
  const kilos = pesoEscritoEnKilos(edicion.peso, unidad);
  if (kilos === null) return null;
  return {
    fecha: edicion.fecha,
    pesoKg: kilos.toFixed(2),
    metodo: edicion.metodo,
    condicionCorporal: textoONulo(sinMiles(edicion.condicionCorporal)),
  };
}
