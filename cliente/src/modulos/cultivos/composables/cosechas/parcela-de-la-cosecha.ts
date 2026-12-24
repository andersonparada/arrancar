import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { CatalogosDeCultivos, CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';

/** Lo que la empresa eligió en `cultivos.cosechas.pedir_parcela`. */
export type PedirParcela = 'opcional' | 'obligatoria' | 'no_pedir';

export type ParcelaDeCosecha = CicloParaLabor['parcelas'][number];

/** Las parcelas del ciclo elegido, esté en curso o cerrado y recibiendo subproductos. */
export function parcelasDelCicloElegido(catalogos: CatalogosDeCultivos, cicloId: string | null): ParcelaDeCosecha[] {
  const ciclos = [...catalogos.ciclosParaLabor, ...catalogos.ciclosCerradosParaSubproductos];
  return ciclos.find(({ id }) => id === cicloId)?.parcelas ?? [];
}

/** Cómo se reparte la renta (`cultivos.renta_en_especie.base_de_la_cosecha`). */
export type BaseDeLaCosecha = 'parcela_anotada' | 'area_sembrada';

/** La base que el ciclo copió con su primera cosecha; nula si aún no tiene: rige la de la empresa. */
export function baseDelCicloElegido(catalogos: CatalogosDeCultivos, cicloId: string | null): BaseDeLaCosecha | null {
  const ciclos = [...catalogos.ciclosParaLabor, ...catalogos.ciclosCerradosParaSubproductos];
  return ciclos.find(({ id }) => id === cicloId)?.baseDeLaCosecha ?? null;
}

/** La última parcela guardada en la pantalla, con su ciclo. */
export interface UltimaParcela {
  cicloId: string;
  parcelaId: string;
}

/**
 * El atajo «La misma: P-07», que no preselecciona nada: solo si el ciclo es el de la última guardada, la parcela sigue
 * en él, se pide, hay entre cuáles elegir y no está ya elegida.
 */
export function laMismaParcela(
  ultima: UltimaParcela | null,
  actual: { cicloId: string | null; parcelas: ParcelaDeCosecha[]; pedir: PedirParcela; elegida: string | null },
): { parcelaId: string; texto: string } | null {
  if (!ultima || ultima.cicloId !== actual.cicloId || actual.pedir === 'no_pedir') return null;
  if (actual.parcelas.length < 2 || actual.elegida === ultima.parcelaId) return null;
  const parcela = actual.parcelas.find(({ parcelaId }) => parcelaId === ultima.parcelaId);
  return parcela ? { parcelaId: parcela.parcelaId, texto: `La misma: ${parcela.parcelaCodigo}` } : null;
}

export const nombreDeParcela = ({ parcelaCodigo, parcelaNombre }: ParcelaDeCosecha): string =>
  `${parcelaCodigo} · ${parcelaNombre}`;

/**
 * La parcela que se manda: con una sola en el ciclo es esa; con varias, la elegida (nunca se preselecciona ninguna,
 * porque la elección mueve la renta); si la empresa no la pide, ninguna.
 */
export function parcelaPorMandar(
  parcelas: ParcelaDeCosecha[],
  pedir: PedirParcela,
  elegida: string | null,
): string | null {
  if (pedir === 'no_pedir') return null;
  if (parcelas.length === 1) return parcelas[0]!.parcelaId;
  return parcelas.some(({ parcelaId }) => parcelaId === elegida) ? elegida : null;
}

/** Lo que falta de la parcela para guardar; solo cuando la empresa la exige y hay entre cuáles elegir. */
export function faltaDeLaParcela(
  parcelas: ParcelaDeCosecha[],
  pedir: PedirParcela,
  elegida: string | null,
): string | null {
  if (pedir !== 'obligatoria' || parcelas.length < 2) return null;
  return parcelaPorMandar(parcelas, pedir, elegida) ? null : 'Elija de qué parcela salió la cosecha.';
}

/** Las parcelas en orden natural por su código, que es lo que se lee primero (P-2 antes de P-10); la primera opción es «No sé», salvo que la empresa exija la parcela. */
export function opcionesDeParcelas(parcelas: ParcelaDeCosecha[], pedir: PedirParcela): OpcionDeRegistro[] {
  const ordenadas = [...parcelas].sort((a, b) =>
    a.parcelaCodigo.localeCompare(b.parcelaCodigo, 'es', { numeric: true }),
  );
  return [
    { valor: null, texto: pedir === 'obligatoria' ? 'Elija la parcela' : 'No sé / varias parcelas' },
    ...ordenadas.map((parcela) => ({ valor: parcela.parcelaId, texto: nombreDeParcela(parcela) })),
  ];
}

/**
 * La ayuda de «No sé», que no impide guardar. La renta solo se menciona a quien puede ver los contratos (a quien pesa no
 * se le habla de contratos ni de dueños) y si la parcela anotada la cambia: con la base por área sembrada no.
 */
export function ayudaSinParcela({ veContratos, base }: { veContratos: boolean; base: BaseDeLaCosecha }): string {
  const conRenta = veContratos && base === 'parcela_anotada';
  const renta = conRenta ? ' De eso depende también la renta en porcentaje.' : '';
  return (
    'Si sabe de qué parcela salió, anótela: con eso se calcula lo de cada parcela.' +
    `${renta} Si sabe cuánto trajo de cada una, registre una cosecha por parcela.`
  );
}

export const SIN_PARCELA_ANOTADA = 'Sin parcela anotada';

/**
 * De qué parcela salió una cosecha ya guardada: su nombre o, con varias en el ciclo y ninguna anotada, que no se anotó.
 * Nulo si no hay qué decir (la empresa no pide la parcela). No menciona contratos, dueños ni renta.
 */
export function parcelaAnotada(
  cosecha: { parcela: { codigo: string; nombre: string } | null; sinParcelaAnotada: boolean },
  pedir: PedirParcela,
): string | null {
  if (cosecha.parcela) return `${cosecha.parcela.codigo} · ${cosecha.parcela.nombre}`;
  return cosecha.sinParcelaAnotada && pedir !== 'no_pedir' ? SIN_PARCELA_ANOTADA : null;
}
