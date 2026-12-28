import type { SinDestetados } from './destete-de-camada.js';
import { diasEntre } from './edad.js';

/** El destete vigente de una camada, como lo necesitan las cifras. */
export interface DesteteParaCifras {
  fecha: string;
  cabezas: number;
  pesoTotalKg: string | null;
  sinDestetados: SinDestetados | null;
}

/** Una camada de la cerda: su parto, el peso de sus lechones al nacer y su destete, si ya se anotó. */
export interface CamadaParaCifras {
  partoId: string;
  fecha: string;
  nacidosVivos: number;
  pesoAlNacerKg: string | null;
  destete: DesteteParaCifras | null;
}

export interface CifrasDeUnaCamada {
  partoId: string;
  fecha: string;
  nacidosVivos: number;
  /** Nulo: sin destete anotado, o los lechones se vendieron o pasaron antes (no se sabe cuántos). */
  destetados: number | null;
  /** Lo que ganó cada lechón por día entre el nacimiento y el destete. */
  gananciaDiariaKg: number | null;
}

/** Las tres cifras de la ficha de una cerda, con el detalle por camada. */
export interface CifrasDeLaCerda {
  nacidosVivos: number;
  destetados: number | null;
  /** Los nacidos vivos de las mismas camadas que suman `destetados`: solo contra estos se comparan. */
  nacidosVivosDeLasDestetadas: number | null;
  /** Días de la última camada destetada a su servicio; nulo si no lo hubo o si la sirvieron lactando. */
  diasDeDesteteAServicio: number | null;
  camadas: CifrasDeUnaCamada[];
}

/** Cuántos destetó: nunca 0 cuando los lechones se vendieron o pasaron antes de anotar el destete. */
export function destetadosDe(destete: DesteteParaCifras | null): number | null {
  if (destete === null || destete.sinDestetados === 'vendidos_o_pasados') return null;
  return destete.cabezas;
}

const conTresDecimales = (valor: number): number => Math.round(valor * 1000) / 1000;

/** (peso al destete por lechón − peso al nacer por lechón) ÷ días; nulo si falta un peso. */
export function gananciaDiariaKg({ fecha, nacidosVivos, pesoAlNacerKg, destete }: CamadaParaCifras): number | null {
  if (destete === null || destete.pesoTotalKg === null || pesoAlNacerKg === null) return null;
  const dias = diasEntre(fecha, destete.fecha);
  if (dias <= 0 || nacidosVivos === 0 || destete.cabezas === 0) return null;
  const ganado = Number(destete.pesoTotalKg) / destete.cabezas - Number(pesoAlNacerKg) / nacidosVivos;
  return conTresDecimales(ganado / dias);
}

/** Lo que además de las camadas cuenta para los intervalos: sus servicios y las fechas de sus partos vigentes. */
export interface HistoriaDeLaCerda {
  servicios: readonly string[];
  partos: readonly string[];
}

/**
 * Del destete al primer servicio antes del siguiente parto; nulo si la sirvieron entre el parto y el destete o si no
 * hay servicio en ese tramo (así un parto anotado sin servicio no infla el intervalo).
 */
function diasADelServicio(camada: CamadaParaCifras, { servicios, partos }: HistoriaDeLaCerda): number | null {
  const { destete, fecha } = camada;
  if (destete === null) return null;
  if (servicios.some((servicio) => servicio > fecha && servicio < destete.fecha)) return null;
  const siguienteParto = [...partos].sort().find((parto) => parto > fecha);
  const siguiente = servicios
    .filter((servicio) => servicio >= destete.fecha && (siguienteParto === undefined || servicio < siguienteParto))
    .sort()[0];
  return siguiente === undefined ? null : diasEntre(destete.fecha, siguiente);
}

/** El de la última camada destetada; nunca el de una anterior si a una posterior ya la sirvieron lactando. */
function diasDeDesteteAServicioDe(enOrden: CamadaParaCifras[], historia: HistoriaDeLaCerda): number | null {
  const ultima = enOrden.filter((camada) => camada.destete !== null).at(-1);
  if (!ultima) return null;
  const posteriores = enOrden.slice(enOrden.indexOf(ultima) + 1);
  const servidaLactando = posteriores.some((c) => historia.servicios.some((servicio) => servicio > c.fecha));
  return servidaLactando ? null : diasADelServicio(ultima, historia);
}

const suma = (valores: number[]): number => valores.reduce((total, valor) => total + valor, 0);

export function cifrasDeLaCerda(camadas: readonly CamadaParaCifras[], historia: HistoriaDeLaCerda): CifrasDeLaCerda {
  const enOrden = [...camadas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const detalle = enOrden.map((camada) => {
    const { partoId, fecha, nacidosVivos, destete } = camada;
    const gananciaDiaria = gananciaDiariaKg(camada);
    return { partoId, fecha, nacidosVivos, destetados: destetadosDe(destete), gananciaDiariaKg: gananciaDiaria };
  });
  const conDato = detalle.flatMap((c) => (c.destetados === null ? [] : [{ ...c, destetados: c.destetados }]));
  const siHayDato = (valores: number[]) => (conDato.length === 0 ? null : suma(valores));
  return {
    nacidosVivos: suma(detalle.map((c) => c.nacidosVivos)),
    destetados: siHayDato(conDato.map((c) => c.destetados)),
    nacidosVivosDeLasDestetadas: siHayDato(conDato.map((c) => c.nacidosVivos)),
    diasDeDesteteAServicio: diasDeDesteteAServicioDe(enOrden, historia),
    camadas: detalle,
  };
}
