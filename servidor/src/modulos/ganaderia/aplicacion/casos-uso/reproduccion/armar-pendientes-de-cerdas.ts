import { diasEntre, sumarDias } from '../../../dominio/ganancia-diaria.js';
import { parametroDeEspecie, type ValoresPorEspecie } from '../../../dominio/parametros-de-especie.js';
import {
  aunSeDiagnostica,
  aunSeEsperaElParto,
  fechaDeDestetarLaCamada,
  fechaDeRepetirCelo,
  fechaDeServirLaDestetada,
  partoEstaCerca,
} from '../../../dominio/pendientes-de-cerdas.js';
import type {
  CamadaPorDestetarDto,
  CamadaSinCerrar,
  HembraConEventos,
  HembraPendienteDto,
  PendientesDeReproduccionDto,
} from '../../dto/pendientes-de-reproduccion.dto.js';

/** Lo que ya se derivó de la cerda. */
export interface SituacionDeCerda {
  estado: string;
  ultimoServicio: string | null;
  ultimoParto: string | null;
  fechaProbable: string | null;
}

export const pendiente = (hembra: HembraConEventos, fechaIndicada: string, hoy: string): HembraPendienteDto => ({
  animalId: hembra.id,
  arete: hembra.arete,
  especie: hembra.especie,
  fechaIndicada,
  diasDeAtraso: diasEntre(fechaIndicada, hoy),
});

const ultimoPartoDe = (hembra: HembraConEventos) =>
  [...hembra.partos].sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1) ?? null;

/**
 * El día del diagnóstico preñada, o el de la gestación desde el último servicio si aún no la diagnostican. Un servicio
 * anterior al último parto ya se cumplió, y a la servida sin diagnóstico se la deja de esperar pasado el plazo.
 */
function partoEsperado(situacion: SituacionDeCerda, gestacion: number | null, hoy: string): string | null {
  if (situacion.fechaProbable) return situacion.fechaProbable;
  const servicio = servicioPorCumplirse(situacion);
  if (servicio === null || gestacion === null) return null;
  const esperado = sumarDias(servicio, gestacion);
  return situacion.estado === 'servida' && !aunSeEsperaElParto(esperado, hoy) ? null : esperado;
}

/** El último servicio de la servida o preñada, si es posterior a su último parto. */
function servicioPorCumplirse({ estado, ultimoServicio, ultimoParto }: SituacionDeCerda): string | null {
  if (estado !== 'servida' && estado !== 'prenada') return null;
  return ultimoServicio !== null && ultimoServicio > (ultimoParto ?? '') ? ultimoServicio : null;
}

/** La servida sin diagnóstico ni parto desde su último servicio. */
function repiteCelo(hembra: HembraConEventos, { estado, ultimoServicio }: SituacionDeCerda, hoy: string) {
  if (estado !== 'servida' || !ultimoServicio) return null;
  if (hembra.diagnosticos.some((d) => d.fecha >= ultimoServicio)) return null;
  return fechaDeRepetirCelo(ultimoServicio, hoy);
}

/** La destetada de su último parto que no ha vuelto a servirse. */
function destetadaSinServir(hembra: HembraConEventos, hoy: string): string | null {
  const parto = ultimoPartoDe(hembra);
  const destete = hembra.destetes.find((d) => d.partoId === parto?.id)?.fecha;
  if (parto === null || destete === undefined) return null;
  const servida = hembra.servicios.some((fecha) => fecha > parto.fecha);
  const prenada = hembra.diagnosticos.some((d) => d.resultado === 'prenada' && d.fecha > parto.fecha);
  return servida || prenada ? null : fechaDeServirLaDestetada(destete, hoy);
}

/** Las listas propias de las cerdas: parto próximo, repite celo y destetada sin servir. */
export function agregarPendientesDeCerda(
  resultado: PendientesDeReproduccionDto,
  hembra: HembraConEventos,
  { situacion, gestacion }: { situacion: SituacionDeCerda; gestacion: number | null },
): void {
  const { hoy } = resultado;
  const parto = partoEsperado(situacion, gestacion, hoy);
  if (parto && partoEstaCerca(parto, hoy)) resultado.proximosPartos.push(pendiente(hembra, parto, hoy));
  const celo = repiteCelo(hembra, situacion, hoy);
  if (celo) resultado.porRepetirCelo.push(pendiente(hembra, celo, hoy));
  const servir = destetadaSinServir(hembra, hoy);
  if (servir) resultado.destetadasSinServir.push(pendiente(hembra, servir, hoy));
}

/** Si a la servida ya no vale la pena diagnosticarla. */
export const yaNoSeDiagnostica = ({ ultimoServicio }: SituacionDeCerda, hoy: string): boolean =>
  ultimoServicio !== null && !aunSeDiagnostica(ultimoServicio, hoy);

/** La última camada de cada cerda que sigue sin destete: un parto nuevo saca de la lista la anterior. */
export function camadasPorDestetar(
  partos: readonly CamadaSinCerrar[],
  hoy: string,
  dias: ValoresPorEspecie,
): CamadaPorDestetarDto[] {
  const ultimos = new Map<string, CamadaSinCerrar>();
  for (const parto of [...partos].sort((a, b) => a.fecha.localeCompare(b.fecha))) ultimos.set(parto.animalId, parto);
  return [...ultimos.values()].flatMap((camada) => {
    const { animalId, arete, especie, partoId, nacidosVivos, loteId } = camada;
    const diasDeDestete = parametroDeEspecie('diasDeDestete', especie, dias);
    if (camada.destetada || loteId === null || diasDeDestete === null) return [];
    const toca = fechaDeDestetarLaCamada(camada.fecha, diasDeDestete, hoy);
    if (toca === null) return [];
    const atraso = diasEntre(toca, hoy);
    return [{ animalId, arete, especie, partoId, nacidosVivos, loteId, fechaIndicada: toca, diasDeAtraso: atraso }];
  });
}
