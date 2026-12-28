import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DesteteDeCamada } from '../../servicios/camadas.api';
import type { Parto, ReproduccionDeLaHembra } from '../../servicios/reproduccion.api';
import type { CamadaElegida } from './edicion-de-destete-de-camada';
import type { HembraElegida } from './edicion-de-servicio';
import { NOMBRES_DE_TIPO_DE_PARTO } from './textos-de-reproduccion';

const cuantos = (cantidad: number, uno: string, varios: string): string | null =>
  cantidad ? `${cantidad} ${cantidad === 1 ? uno : varios}` : null;

/** «Normal · 12 vivos · 1 muerto · 1 momia». */
export function detalleDeCamada(parto: Parto): string {
  const tipo = parto.tipo === 'nacido_muerto' ? 'Nacieron muertos' : NOMBRES_DE_TIPO_DE_PARTO[parto.tipo];
  return [
    tipo,
    cuantos(parto.criasVivas, 'vivo', 'vivos'),
    cuantos(parto.criasMuertas, 'muerto', 'muertos'),
    cuantos(parto.criasMomificadas ?? 0, 'momia', 'momias'),
    parto.motivoDeAnulacion ? `anulado: ${parto.motivoDeAnulacion}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Cómo terminó la camada; sin lechones vivos no hay nada que destetar. */
export function textoDelDestete(destete: DesteteDeCamada | null, nacidosVivos: number): string {
  if (!destete) return nacidosVivos ? 'Sin destete anotado' : '';
  const fecha = formatearFecha(destete.fecha);
  if (destete.sinDestetados === 'murieron') return `Murieron todos (anotado el ${fecha})`;
  if (destete.sinDestetados === 'vendidos_o_pasados')
    return `Ya los había vendido o pasado (anotado el ${fecha}; sin dato de destetados)`;
  return `Destetó ${destete.cabezas} el ${fecha}`;
}

/** Cada parto de la cerda, del más reciente, con su destete vigente y si todavía falta anotarlo. */
export function camadasDeLaCerda({ partos, destetesDeCamada }: ReproduccionDeLaHembra) {
  return [...partos]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((parto) => {
      const destete = (destetesDeCamada ?? []).find((d) => d.partoId === parto.id && d.estado === 'vigente') ?? null;
      const porDestetar = parto.estado === 'vigente' && !!parto.loteDeCriasId && !destete;
      return { parto, destete, porDestetar };
    });
}

/** La camada más reciente que sigue sin destete, para el botón «Destetar» de la ficha. */
export function camadaPorDestetar(reproduccion: ReproduccionDeLaHembra, madre: HembraElegida): CamadaElegida | null {
  const [ultima] = camadasDeLaCerda(reproduccion).filter(({ parto }) => parto.estado === 'vigente');
  return ultima?.porDestetar ? camadaElegida(ultima.parto, madre) : null;
}

export const camadaElegida = (parto: Parto, madre: HembraElegida): CamadaElegida => ({
  partoId: parto.id,
  madre,
  nacidosVivos: parto.criasVivas,
  loteId: parto.loteDeCriasId ?? '',
});
