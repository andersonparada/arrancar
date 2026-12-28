import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CifrasDeLaCerda, DesteteDeCamada } from '../../servicios/camadas.api';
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

export interface CifraDeCerda {
  texto: string;
  valor: string;
  nota?: string;
}

/** Los destetados van contra los nacidos de sus mismas camadas: la que aún mama no es mortalidad. */
function cifraDeDestetados(cifras: CifrasDeLaCerda): CifraDeCerda | null {
  const { destetados, nacidosVivos, nacidosVivosDeLasDestetadas: deEllas } = cifras;
  if (destetados === null || deEllas === null) return null;
  const nota = deEllas === nacidosVivos ? undefined : 'Solo camadas con destete anotado.';
  return { texto: 'Destetados', valor: `${destetados} de ${deEllas}`, nota };
}

/** Las tres cifras de la ficha; la que no tiene dato no se muestra. */
export function cifrasParaMostrar(cifras: CifrasDeLaCerda | null | undefined): CifraDeCerda[] {
  if (!cifras?.camadas.length) return [];
  const dias = cifras.diasDeDesteteAServicio;
  return [
    { texto: 'Nacidos vivos', valor: String(cifras.nacidosVivos) },
    cifraDeDestetados(cifras),
    dias === null ? null : { texto: 'Días de destete a servicio', valor: String(dias) },
  ].filter((cifra): cifra is CifraDeCerda => cifra !== null);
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
