import { diasEntre, sumarDias } from '../../../dominio/ganancia-diaria.js';
import { parametroDeEspecie, type ValoresPorEspecie } from '../../../dominio/parametros-de-especie.js';
import {
  aunSeDiagnostica,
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
  fechaProbable: string | null;
}

export const pendiente = (hembra: HembraConEventos, fechaIndicada: string, hoy: string): HembraPendienteDto => ({
  animalId: hembra.id,
  arete: hembra.arete,
  especie: hembra.especie,
  fechaIndicada,
  diasDeAtraso: diasEntre(fechaIndicada, hoy),
});

const ultimoPartoDe = (hembra: HembraConEventos): string =>
  hembra.partos
    .map((p) => p.fecha)
    .sort()
    .at(-1) ?? '';

/** El día del diagnóstico preñada, o el de la gestación desde el último servicio si aún no la diagnostican. */
function partoEsperado(situacion: SituacionDeCerda, gestacion: number | null): string | null {
  if (situacion.fechaProbable) return situacion.fechaProbable;
  const sinDiagnostico = situacion.estado === 'servida' || situacion.estado === 'prenada';
  if (!sinDiagnostico || !situacion.ultimoServicio || gestacion === null) return null;
  return sumarDias(situacion.ultimoServicio, gestacion);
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
  const destete = hembra.destetes
    .map((d) => d.fecha)
    .filter((fecha) => fecha >= parto)
    .sort()
    .at(-1);
  if (parto === '' || destete === undefined) return null;
  const servida = hembra.servicios.some((fecha) => fecha > parto);
  const prenada = hembra.diagnosticos.some((d) => d.resultado === 'prenada' && d.fecha > parto);
  return servida || prenada ? null : fechaDeServirLaDestetada(destete, hoy);
}

/** Las listas propias de las cerdas: parto próximo, repite celo y destetada sin servir. */
export function agregarPendientesDeCerda(
  resultado: PendientesDeReproduccionDto,
  hembra: HembraConEventos,
  { situacion, gestacion }: { situacion: SituacionDeCerda; gestacion: number | null },
): void {
  const { hoy } = resultado;
  const parto = partoEsperado(situacion, gestacion);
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
