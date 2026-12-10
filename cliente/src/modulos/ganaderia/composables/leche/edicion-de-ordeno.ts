import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeCorreccionDeOrdeno, DatosDeEntrega, Ordeno, TurnoDeOrdeno } from '../../servicios/leche.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import type { Especie } from '../especies';
import { aCentilitros, centilitrosOCero, deCentilitros } from './litros';

/** Una fila de «A quién se entregó»: con tercero, su nombre sale del tercero; sin él, se escribe. */
export interface EdicionDeEntrega {
  compradorId: string | null;
  comprador: string;
  litros: string;
  referencia: string;
}

/** Lo que se escribe al registrar o corregir el ordeño de una finca. */
export interface EdicionDeOrdeno {
  /** El ordeño que se corrige; `null` al registrar uno nuevo. */
  id: string | null;
  fecha: string;
  especie: Especie;
  turno: TurnoDeOrdeno;
  hembras: string;
  litrosTotales: string;
  litrosATerneros: string;
  litrosConsumoInterno: string;
  litrosDescartados: string;
  observaciones: string;
  entregas: EdicionDeEntrega[];
}

/** Cada destino que se escribe, con el nombre que ve el operador (la entregada sale de las entregas y la merma, de la resta). */
export const DESTINOS_ESCRITOS = [
  ['litrosATerneros', 'A los terneros'],
  ['litrosConsumoInterno', 'Consumo de la casa'],
  ['litrosDescartados', 'Descartada'],
] as const;

export const entregaNueva = (): EdicionDeEntrega => ({ compradorId: null, comprador: '', litros: '', referencia: '' });

/** El turno que toca a esta hora: antes del mediodía, la mañana; después, la tarde. */
export const turnoDeLaHora = (hora: number): TurnoDeOrdeno => (hora < 12 ? 'manana' : 'tarde');

export const ordenoNuevo = (
  hoy: string = hoyEnIso(),
  turno: TurnoDeOrdeno = turnoDeLaHora(new Date().getHours()),
  especie: Especie = 'bovino',
): EdicionDeOrdeno => ({
  id: null,
  fecha: hoy,
  especie,
  turno,
  hembras: '',
  litrosTotales: '',
  litrosATerneros: '',
  litrosConsumoInterno: '',
  litrosDescartados: '',
  observaciones: '',
  entregas: [],
});

const sinCeros = (litros: string): string => (Number(litros) === 0 ? '' : String(Number(litros)));

/** Un ordeño guardado, listo para corregir: los destinos en cero quedan vacíos. */
export const ordenoParaCorregir = (ordeno: Ordeno): EdicionDeOrdeno => ({
  id: ordeno.id,
  fecha: ordeno.fecha,
  especie: ordeno.especie,
  turno: ordeno.turno,
  hembras: textoDeEdicion(ordeno.hembrasOrdenadas),
  litrosTotales: String(Number(ordeno.litrosTotales)),
  litrosATerneros: sinCeros(ordeno.litrosATerneros),
  litrosConsumoInterno: sinCeros(ordeno.litrosConsumoInterno),
  litrosDescartados: sinCeros(ordeno.litrosDescartados),
  observaciones: textoDeEdicion(ordeno.observaciones),
  entregas: ordeno.entregas.map((entrega) => ({
    compradorId: entrega.compradorId,
    comprador: entrega.compradorId ? '' : entrega.comprador,
    litros: String(Number(entrega.litros)),
    referencia: textoDeEdicion(entrega.referencia),
  })),
});

/** Adónde fue la leche, en centilitros; `null` en un dato si lo escrito no es un número de litros válido. */
export interface ReparticionDeLeche {
  total: number | null;
  entregada: number | null;
  aTerneros: number | null;
  consumo: number | null;
  descartada: number | null;
  /** Lo que falta para que los destinos sumen el total; negativo si los destinos pasan del total. */
  merma: number | null;
}

/** La leche entregada es la suma de las entregas por comprador. */
function sumaDeEntregas(entregas: EdicionDeEntrega[]): number | null {
  let suma = 0;
  for (const entrega of entregas) {
    const litros = centilitrosOCero(entrega.litros);
    if (litros === null) return null;
    suma += litros;
  }
  return suma;
}

/** El reparto de la leche del ordeño; la merma es lo que falta (el operador no la escribe). */
export function repartoDeLeche(edicion: EdicionDeOrdeno): ReparticionDeLeche {
  const total = aCentilitros(edicion.litrosTotales);
  const entregada = sumaDeEntregas(edicion.entregas);
  const aTerneros = centilitrosOCero(edicion.litrosATerneros);
  const consumo = centilitrosOCero(edicion.litrosConsumoInterno);
  const descartada = centilitrosOCero(edicion.litrosDescartados);
  const partes = [entregada, aTerneros, consumo, descartada];
  const merma =
    total === null || partes.includes(null) ? null : total - (partes as number[]).reduce((a, b) => a + b, 0);
  return { total, entregada, aTerneros, consumo, descartada, merma };
}

function erroresDeEntregas(entregas: EdicionDeEntrega[]): Record<string, string> {
  const errores: Record<string, string> = {};
  entregas.forEach((entrega, indice) => {
    if (!entrega.compradorId && !entrega.comprador.trim())
      errores[`entregas.${indice}.comprador`] = 'Elija el comprador o escriba su nombre.';
    const litros = aCentilitros(entrega.litros);
    if (litros === null || litros <= 0)
      errores[`entregas.${indice}.litros`] = 'Escriba los litros como un número mayor que cero.';
  });
  return errores;
}

function erroresDeDestinos(edicion: EdicionDeOrdeno): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const [campo, nombre] of DESTINOS_ESCRITOS)
    if (centilitrosOCero(edicion[campo]) === null)
      errores[campo] = `Escriba los litros de «${nombre}» como un número, o déjelo vacío.`;
  return errores;
}

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeOrdeno(edicion: EdicionDeOrdeno): Record<string, string> {
  const errores: Record<string, string> = {};
  const total = aCentilitros(edicion.litrosTotales);
  if (total === null || total <= 0) errores.litrosTotales = 'Escriba los litros totales como un número mayor que cero.';
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha del ordeño.';
  const hembras = edicion.hembras.trim();
  if (hembras && !/^\d{1,5}$/.test(hembras))
    errores.hembrasOrdenadas = 'Escriba cuántas hembras se ordeñaron, en número entero.';
  const reparto = repartoDeLeche(edicion);
  if (reparto.merma !== null && reparto.merma < 0)
    errores.litrosTotales = `Los destinos pasan del total por ${deCentilitros(-reparto.merma)} L: revise los litros.`;
  return { ...errores, ...erroresDeDestinos(edicion), ...erroresDeEntregas(edicion.entregas) };
}

/** Lo que falta para guardar, dicho como instrucción; vacío si ya se puede. */
export const queFaltaParaGuardar = (edicion: EdicionDeOrdeno): string =>
  Object.values(erroresDeOrdeno(edicion))[0] ?? '';

function datosDeEntrega(entrega: EdicionDeEntrega): DatosDeEntrega {
  return {
    compradorId: entrega.compradorId,
    comprador: entrega.compradorId ? null : textoONulo(entrega.comprador),
    litros: deCentilitros(aCentilitros(entrega.litros) ?? 0),
    referencia: textoONulo(entrega.referencia),
  };
}

/** Lo que se manda al servidor; `null` si aún falta algo. La merma y lo entregado salen del reparto. */
export function datosDeOrdeno(edicion: EdicionDeOrdeno): DatosDeCorreccionDeOrdeno | null {
  const reparto = repartoDeLeche(edicion);
  if (queFaltaParaGuardar(edicion) || reparto.total === null || reparto.merma === null) return null;
  const litros = (centilitros: number | null): string => deCentilitros(centilitros ?? 0);
  return {
    fecha: edicion.fecha,
    especie: edicion.especie,
    turno: edicion.turno,
    hembrasOrdenadas: edicion.hembras.trim() ? Number(edicion.hembras) : null,
    litrosTotales: litros(reparto.total),
    litrosEntregados: litros(reparto.entregada),
    litrosATerneros: litros(reparto.aTerneros),
    litrosConsumoInterno: litros(reparto.consumo),
    litrosDescartados: litros(reparto.descartada),
    litrosMerma: litros(reparto.merma),
    observaciones: textoONulo(edicion.observaciones),
    entregas: edicion.entregas.map(datosDeEntrega),
  };
}
