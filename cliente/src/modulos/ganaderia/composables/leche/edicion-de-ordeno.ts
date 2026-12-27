import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeCorreccionDeOrdeno, DatosDeEntrega, Ordeno, TurnoDeOrdeno } from '../../servicios/leche.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import type { Especie } from '../especies';
import { criasQueMaman } from '../textos-por-especie';
import { aCentilitros, centilitrosOCero, deCentilitros } from './litros';
import { repartoDeLeche } from './reparto-de-leche';
import {
  centesimasACentilitros,
  EN_LITROS,
  cantidadDeLeche,
  nombreDeUnidad,
  textoEnUnidad,
  type UnidadDeLeche,
} from './unidad-de-leche';

export { repartoDeLeche, type ReparticionDeLeche } from './reparto-de-leche';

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
export const destinosEscritos = (especie: Especie) =>
  [
    ['litrosATerneros', `A ${criasQueMaman(especie)}`],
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

const sinCeros = (litros: string, unidad: UnidadDeLeche): string =>
  Number(litros) === 0 ? '' : textoEnUnidad(litros, unidad);

/** Un ordeño guardado, listo para corregir en la unidad de la empresa: los destinos en cero quedan vacíos. */
export const ordenoParaCorregir = (ordeno: Ordeno, unidad: UnidadDeLeche = EN_LITROS): EdicionDeOrdeno => ({
  id: ordeno.id,
  fecha: ordeno.fecha,
  especie: ordeno.especie,
  turno: ordeno.turno,
  hembras: textoDeEdicion(ordeno.hembrasOrdenadas),
  litrosTotales: textoEnUnidad(ordeno.litrosTotales, unidad),
  litrosATerneros: sinCeros(ordeno.litrosATerneros, unidad),
  litrosConsumoInterno: sinCeros(ordeno.litrosConsumoInterno, unidad),
  litrosDescartados: sinCeros(ordeno.litrosDescartados, unidad),
  observaciones: textoDeEdicion(ordeno.observaciones),
  entregas: ordeno.entregas.map((entrega) => ({
    compradorId: entrega.compradorId,
    comprador: entrega.compradorId ? '' : entrega.comprador,
    litros: textoEnUnidad(entrega.litros, unidad),
    referencia: textoDeEdicion(entrega.referencia),
  })),
});

function erroresDeEntregas(entregas: EdicionDeEntrega[], unidad: UnidadDeLeche): Record<string, string> {
  const errores: Record<string, string> = {};
  entregas.forEach((entrega, indice) => {
    if (!entrega.compradorId && !entrega.comprador.trim())
      errores[`entregas.${indice}.comprador`] = 'Elija el comprador o escriba su nombre.';
    const cantidad = aCentilitros(entrega.litros);
    if (cantidad === null || cantidad <= 0)
      errores[`entregas.${indice}.litros`] = `Escriba las ${nombreDeUnidad(unidad)} como un número mayor que cero.`;
  });
  return errores;
}

function erroresDeDestinos(edicion: EdicionDeOrdeno, unidad: UnidadDeLeche): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const [campo, nombre] of destinosEscritos(edicion.especie))
    if (centilitrosOCero(edicion[campo]) === null)
      errores[campo] = `Escriba las ${nombreDeUnidad(unidad)} de «${nombre}» como un número, o déjelo vacío.`;
  return errores;
}

const hembrasValidas = (texto: string): boolean => !texto.trim() || /^\d{1,5}$/.test(texto.trim());

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeOrdeno(edicion: EdicionDeOrdeno, unidad: UnidadDeLeche = EN_LITROS): Record<string, string> {
  const errores: Record<string, string> = {};
  const total = aCentilitros(edicion.litrosTotales);
  if (total === null || total <= 0)
    errores.litrosTotales = `Escriba el total de leche en ${nombreDeUnidad(unidad)} como un número mayor que cero.`;
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha del ordeño.';
  if (!hembrasValidas(edicion.hembras))
    errores.hembrasOrdenadas = 'Escriba cuántas hembras se ordeñaron, en número entero.';
  const { merma } = repartoDeLeche(edicion);
  if (merma !== null && merma < 0)
    errores.litrosTotales = `Los destinos pasan del total por ${cantidadDeLeche(-merma / 100, unidad)}: revise las cantidades.`;
  return { ...errores, ...erroresDeDestinos(edicion, unidad), ...erroresDeEntregas(edicion.entregas, unidad) };
}

/** Lo que falta para guardar, dicho como instrucción; vacío si ya se puede. */
export const queFaltaParaGuardar = (edicion: EdicionDeOrdeno, unidad: UnidadDeLeche = EN_LITROS): string =>
  Object.values(erroresDeOrdeno(edicion, unidad))[0] ?? '';

/** Lo escrito en la unidad de la empresa, como los litros con dos decimales que guarda el servidor. */
const enLitros = (escrito: number | null, unidad: UnidadDeLeche): string =>
  deCentilitros(centesimasACentilitros(escrito ?? 0, unidad));

function datosDeEntrega(entrega: EdicionDeEntrega, unidad: UnidadDeLeche): DatosDeEntrega {
  return {
    compradorId: entrega.compradorId,
    comprador: entrega.compradorId ? null : textoONulo(entrega.comprador),
    litros: enLitros(aCentilitros(entrega.litros), unidad),
    referencia: textoONulo(entrega.referencia),
  };
}

/**
 * Las cantidades ya en centilitros (litros), cada una redondeada sola. Lo entregado es la suma de las entregas
 * convertidas y, si el redondeo hace que los destinos pasen del total por un centilitro, el total sube a esa suma,
 * para que siempre cuadre como exige el servidor.
 */
function cantidadesEnLitros(
  edicion: EdicionDeOrdeno,
  reparto: ReturnType<typeof repartoDeLeche>,
  unidad: UnidadDeLeche,
) {
  const aLitros = (valor: number | null) => centesimasACentilitros(valor ?? 0, unidad);
  const entregado = edicion.entregas.reduce((suma, entrega) => suma + aLitros(aCentilitros(entrega.litros)), 0);
  const destinos = entregado + aLitros(reparto.aTerneros) + aLitros(reparto.consumo) + aLitros(reparto.descartada);
  const total = Math.max(aLitros(reparto.total), destinos);
  return { entregado, total, merma: total - destinos };
}

/**
 * Lo que se manda al servidor, siempre en litros; `null` si aún falta algo. La merma y lo entregado salen del reparto.
 * Lo escrito en botellas se convierte con la medida de la botella.
 */
export function datosDeOrdeno(
  edicion: EdicionDeOrdeno,
  unidad: UnidadDeLeche = EN_LITROS,
): DatosDeCorreccionDeOrdeno | null {
  const reparto = repartoDeLeche(edicion);
  if (queFaltaParaGuardar(edicion, unidad) || reparto.total === null || reparto.merma === null) return null;
  const litros = cantidadesEnLitros(edicion, reparto, unidad);
  return {
    fecha: edicion.fecha,
    especie: edicion.especie,
    turno: edicion.turno,
    hembrasOrdenadas: edicion.hembras.trim() ? Number(edicion.hembras) : null,
    litrosTotales: deCentilitros(litros.total),
    litrosEntregados: deCentilitros(litros.entregado),
    litrosATerneros: enLitros(reparto.aTerneros, unidad),
    litrosConsumoInterno: enLitros(reparto.consumo, unidad),
    litrosDescartados: enLitros(reparto.descartada, unidad),
    litrosMerma: deCentilitros(litros.merma),
    observaciones: textoONulo(edicion.observaciones),
    entregas: edicion.entregas.map((entrega) => datosDeEntrega(entrega, unidad)),
  };
}
