import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { EstadoDeMargen, MargenDeMerma } from '../../servicios/mermas.api';

export const ETIQUETAS_DE_ESTADO_DE_MARGEN: Record<EstadoDeMargen, string> = {
  vigente: 'Vigente',
  por_empezar: 'Todavía no empieza',
  vencido: 'Vencido',
  anulado: 'Anulado',
};

export const tituloDeMargen = ({ respaldo, emisor }: Pick<MargenDeMerma, 'respaldo' | 'emisor'>): string =>
  respaldo === 'dictamen' ? `Dictamen de ${emisor}` : 'Porcentaje de control';

/** Una bodega sin nombre es una que la persona no ve: no es lo mismo que valer para todas. */
const bodegaEnTexto = ({ bodegaId, bodegaNombre }: MargenDeMerma['articulos'][number]): string =>
  bodegaId === null ? 'todas las bodegas' : (bodegaNombre ?? 'una bodega que usted no ve');

const articuloEnTexto = (articulo: MargenDeMerma['articulos'][number]) =>
  `${articulo.articuloNombre}: ${Number(articulo.porcentaje)} % de lo vendido (${bodegaEnTexto(articulo)})`;

export function detallesDeMargen(margen: MargenDeMerma): DetalleDeRegistro[] {
  const fin = margen.finPuestoPorLaEmpresa ? ' (la puso la empresa)' : '';
  return [
    {
      etiqueta: 'Vale',
      valor: `${formatearFecha(margen.valeDesde)} al ${formatearFecha(margen.valeHasta)}${fin}`,
      largo: true,
    },
    { etiqueta: 'Artículos', valor: margen.articulos.map(articuloEnTexto).join('; '), largo: true },
    ...(margen.motivoDeAnulacion
      ? [{ etiqueta: 'Motivo de la anulación', valor: margen.motivoDeAnulacion, largo: true }]
      : []),
  ];
}

export const TEXTO_DEL_DICTAMEN =
  'El dictamen respalda la merma ante el ISR. Para el IVA de un perecedero, el reglamento pide acta de un auditor de la SAT o acta notarial. Consulte a su contador.';

export const TEXTO_DE_QUE_ES_MERMA =
  'La merma normal es lo que se seca, se evapora o pierde peso. Lo que se arruina, se vence o se bota no es merma: regístrelo antes en Ajustes con su causa.';
