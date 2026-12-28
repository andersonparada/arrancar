import { formatearCantidad, formatearFecha, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Lote } from '../../servicios/lotes.api';
import { kilosALibras, type UnidadDePeso, LIBRAS_POR_KILO } from '../animales/conversion-de-peso';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { NOMBRES_DE_PROPIEDAD } from '../animales/textos-de-animales';
import { NOMBRES_DE_ESPECIE } from '../especies';
import { NOMBRES_DE_FINALIDAD } from './edicion-de-lote';
import { diasALaMeta, esPlanDeLevante, textoDeDiasALaMeta } from './plan-de-levante';

/** Un peso guardado en kilos, en la unidad de la empresa; raya si no hay. */
export const peso = (kilos: string | number | null, unidad: UnidadDePeso) =>
  kilos === null ? '—' : formatearCantidad(unidad === 'lb' ? kilosALibras(Number(kilos)) : Number(kilos), unidad, 2);

/** Una ganancia diaria guardada en kilos, en la unidad de la empresa; raya si no hay. */
export const ganancia = (kilos: string | number | null, unidad: UnidadDePeso) =>
  kilos === null
    ? '—'
    : formatearCantidad(unidad === 'lb' ? Number(kilos) * LIBRAS_POR_KILO : Number(kilos), `${unidad} por día`, 3);

const cabezas = (cantidad: number) => (cantidad === 1 ? '1 cabeza' : `${cantidad} cabezas`);

/** Lo que muestra la tarjeta del lote además de su nombre: lo que se necesita para elegirlo de un vistazo. */
export function detallesDeLaTarjeta(
  lote: Lote,
  hoy: string = hoyEnIso(),
  unidad: UnidadDePeso = 'kg',
): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Finca', valor: lote.localidadNombre },
    { etiqueta: 'Cabezas', valor: cabezas(lote.cabezas) },
    { etiqueta: 'Finalidad', valor: formatearOpcion(NOMBRES_DE_FINALIDAD, lote.finalidad) },
    { etiqueta: 'Especie', valor: NOMBRES_DE_ESPECIE[lote.especie] },
  ];
  if (lote.instalacionNombre) detalles.push({ etiqueta: 'Instalación', valor: lote.instalacionNombre });
  if (lote.pesoMetaKg !== null) detalles.push({ etiqueta: 'Peso meta', valor: peso(lote.pesoMetaKg, unidad) });
  if (lote.fechaObjetivo && lote.estado === 'abierto')
    detalles.push({ etiqueta: 'Meta', valor: textoDeDiasALaMeta(diasALaMeta(lote.fechaObjetivo, hoy)) });
  return detalles;
}

/** Lo que muestra la ficha del lote. */
export function detallesDeLaFicha(lote: Lote): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Código', valor: formatearTexto(lote.codigo) },
    { etiqueta: 'Finca', valor: lote.localidadNombre },
    { etiqueta: 'Especie', valor: NOMBRES_DE_ESPECIE[lote.especie] },
    { etiqueta: 'Finalidad', valor: formatearOpcion(NOMBRES_DE_FINALIDAD, lote.finalidad) },
    { etiqueta: 'Inicio', valor: formatearFecha(lote.fechaDeInicio) },
    { etiqueta: 'Cabezas', valor: cabezas(lote.cabezas) },
  ];
  if (lote.instalacionNombre) detalles.push({ etiqueta: 'Instalación', valor: lote.instalacionNombre });
  if (lote.manejo === 'por_cabezas') {
    detalles.push({ etiqueta: 'Se lleva', valor: 'Por cabezas' });
    if (lote.propiedad) detalles.push({ etiqueta: 'De quién son', valor: NOMBRES_DE_PROPIEDAD[lote.propiedad] });
  }
  if (lote.lineaGenetica) detalles.push({ etiqueta: 'Línea genética', valor: lote.lineaGenetica });
  if (lote.fechaDeCierre) detalles.push({ etiqueta: 'Cerrado el', valor: formatearFecha(lote.fechaDeCierre) });
  if (lote.observaciones) detalles.push({ etiqueta: 'Observaciones', valor: lote.observaciones, largo: true });
  return detalles;
}

/** Las metas del plan de levante, para su tarjeta en la ficha; vacío si el lote no es un plan. */
export function detallesDelPlan(
  lote: Lote,
  hoy: string = hoyEnIso(),
  unidad: UnidadDePeso = 'kg',
): DetalleDeRegistro[] {
  if (!esPlanDeLevante(lote)) return [];
  return [
    { etiqueta: 'Peso meta', valor: peso(lote.pesoMetaKg, unidad) },
    { etiqueta: 'Ganancia diaria meta', valor: ganancia(lote.gdpMetaKg, unidad) },
    { etiqueta: 'Fecha objetivo', valor: formatearFecha(lote.fechaObjetivo) },
    { etiqueta: 'Tiempo a la meta', valor: textoDeDiasALaMeta(diasALaMeta(lote.fechaObjetivo, hoy)) },
  ];
}
