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
  /** Días del último destete con servicio posterior; nulo si la sirvieron lactando. */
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

/** Del destete al primer servicio siguiente; nulo si la sirvieron entre el parto y el destete o aún no hay servicio. */
function diasADelServicio(camada: CamadaParaCifras, servicios: readonly string[]): number | null {
  const { destete, fecha } = camada;
  if (destete === null) return null;
  if (servicios.some((servicio) => servicio > fecha && servicio < destete.fecha)) return null;
  const siguiente = servicios.filter((servicio) => servicio >= destete.fecha).sort()[0];
  return siguiente === undefined ? null : diasEntre(destete.fecha, siguiente);
}

export function cifrasDeLaCerda(camadas: readonly CamadaParaCifras[], servicios: readonly string[]): CifrasDeLaCerda {
  const enOrden = [...camadas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const detalle = enOrden.map((camada) => {
    const { partoId, fecha, nacidosVivos, destete } = camada;
    const gananciaDiaria = gananciaDiariaKg(camada);
    return { partoId, fecha, nacidosVivos, destetados: destetadosDe(destete), gananciaDiariaKg: gananciaDiaria };
  });
  const conDato = detalle.flatMap((c) => (c.destetados === null ? [] : [c.destetados]));
  const intervalos = enOrden.map((camada) => diasADelServicio(camada, servicios)).filter((dias) => dias !== null);
  return {
    nacidosVivos: detalle.reduce((suma, c) => suma + c.nacidosVivos, 0),
    destetados: conDato.length === 0 ? null : conDato.reduce((suma, cabezas) => suma + cabezas, 0),
    diasDeDesteteAServicio: intervalos.at(-1) ?? null,
    camadas: detalle,
  };
}
