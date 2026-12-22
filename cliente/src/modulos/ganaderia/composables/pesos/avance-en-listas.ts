import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { AnimalEnLista } from '../../servicios/animales.api';
import type { LoteEnLista } from '../../servicios/lotes.api';
import type { UnidadDePeso } from '../animales/conversion-de-peso';
import { ganancia, peso } from '../lotes/detalles-de-lote';

const porcentaje = (valor: number | null): string => (valor === null ? '' : ` (${Math.round(valor)} % de la meta)`);

/**
 * El último peso y la ganancia diaria del animal para su tarjeta del hato; «Sin pesar» si nunca se pesó y nada sin
 * permiso de ver pesajes.
 */
export function detallesDePesoDelAnimal(animal: AnimalEnLista, unidad: UnidadDePeso): DetalleDeRegistro[] {
  if (!animal.verPesos) return [];
  if (animal.ultimoPesoKg === null) return [{ etiqueta: 'Último peso', valor: 'Sin pesar' }];
  const fecha = animal.fechaDelUltimoPeso ? ` · ${formatearFecha(animal.fechaDelUltimoPeso)}` : '';
  return [
    { etiqueta: 'Último peso', valor: `${peso(animal.ultimoPesoKg, unidad)}${fecha}` },
    { etiqueta: 'Ganancia diaria', valor: ganancia(animal.gananciaDiariaKg, unidad) },
  ];
}

/** Cuándo llega el lote a su peso meta a su ritmo actual; vacío si no se puede calcular. */
export function textoDeLlegadaALaMeta(lote: LoteEnLista): string {
  const proyeccion = lote.avance?.proyeccion;
  if (!proyeccion || lote.estado === 'cerrado') return '';
  if (proyeccion.dias <= 0) return 'Ya alcanzó el peso meta';
  return `${formatearFecha(proyeccion.fecha)} (en ${proyeccion.dias} ${proyeccion.dias === 1 ? 'día' : 'días'})`;
}

/**
 * El avance del lote contra su plan para su tarjeta: peso promedio y ganancia real con su porcentaje de la meta, y a
 * qué ritmo llega. Un lote sin plan solo muestra su peso promedio cuando ya se pesó; con plan y sin pesajes, «Sin pesar». Sin permiso de ver pesajes
 * (`avance` nulo) no muestra nada.
 */
export function detallesDeAvanceDelLote(lote: LoteEnLista, unidad: UnidadDePeso): DetalleDeRegistro[] {
  const { avance } = lote;
  if (!avance) return [];
  const tienePlan = lote.pesoMetaKg !== null || lote.gdpMetaKg !== null;
  if (avance.pesoPromedioKg === null) return tienePlan ? [{ etiqueta: 'Peso promedio', valor: 'Sin pesar' }] : [];
  const detalles: DetalleDeRegistro[] = [
    {
      etiqueta: 'Peso promedio',
      valor: `${peso(avance.pesoPromedioKg, unidad)}${porcentaje(avance.porcentajeDeLaMetaDePeso)}`,
    },
  ];
  if (avance.gananciaDiariaKg !== null)
    detalles.push({
      etiqueta: 'Ganancia diaria',
      valor: `${ganancia(avance.gananciaDiariaKg, unidad)}${porcentaje(avance.porcentajeDeLaMetaDeGanancia)}`,
    });
  const llegada = textoDeLlegadaALaMeta(lote);
  if (llegada) detalles.push({ etiqueta: 'Llega a la meta', valor: llegada });
  return detalles;
}
