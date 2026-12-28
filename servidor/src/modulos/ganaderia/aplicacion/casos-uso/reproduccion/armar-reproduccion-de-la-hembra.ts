import { cifrasDeLaCerda } from '../../../dominio/cifras-de-la-cerda.js';
import { estadoReproductivo, type EventosParaElEstado } from '../../../dominio/estado-reproductivo.js';
import { indicadoresDeLaHembra } from '../../../dominio/indicadores-reproductivos.js';
import type { Lactancia } from '../../../dominio/lactancia.js';
import { cuentaComoParto } from '../../../dominio/reglas-del-parto.js';
import type { DesteteDeCamadaDto } from '../../dto/destete-de-camada.dto.js';
import type { DiagnosticoDto, PartoDto, ReproduccionDeLaHembraDto, ServicioDto } from '../../dto/reproduccion.dto.js';

/** Todo lo reproductivo que se leyó de la hembra. */
export interface EventosDeLaHembra {
  servicios: ServicioDto[];
  diagnosticos: DiagnosticoDto[];
  partos: PartoDto[];
  lactancias: Lactancia[];
  /** Solo en las cerdas. */
  camada?: CamadasDeLaCerda;
}

/** Lo que además se lee de una cerda: sus destetes y el peso al nacer de cada camada, por parto. */
export interface CamadasDeLaCerda {
  destetes: DesteteDeCamadaDto[];
  pesosAlNacer: Map<string, string>;
}

/** La hembra tal como la necesita el armado: su nacimiento y el día de hoy. */
export interface ContextoDeLaHembra {
  hembraId: string;
  fechaDeNacimiento: string | null;
  hoy: string;
}

const porFecha = <T extends { fecha: string }>(filas: readonly T[]): T[] =>
  [...filas].sort((a, b) => a.fecha.localeCompare(b.fecha));

const masReciente = (fechas: readonly string[]): string | null => [...fechas].sort().at(-1) ?? null;

/** Las camadas vivas de la cerda con su destete vigente, como las necesitan las cifras. */
function camadasPara(partos: PartoDto[], { destetes, pesosAlNacer }: CamadasDeLaCerda) {
  return partos
    .filter((parto) => parto.loteDeCriasId !== null)
    .map((parto) => ({
      partoId: parto.id,
      fecha: parto.fecha,
      nacidosVivos: parto.criasVivas,
      pesoAlNacerKg: pesosAlNacer.get(parto.id) ?? null,
      destete: destetes.find((d) => d.partoId === parto.id && d.estado === 'vigente') ?? null,
    }));
}

/** En las cerdas no se muestran los días abiertos ni la duración de la lactancia: se miden por camada. */
function conCamadas(
  dto: ReproduccionDeLaHembraDto,
  vigentes: PartoDto[],
  camada: CamadasDeLaCerda,
): ReproduccionDeLaHembraDto {
  const indicadores = { ...dto.indicadores, diasAbiertos: null, duracionDeLaLactanciaDias: null };
  const servicios = dto.servicios.map((s) => s.fecha);
  const partos = vigentes.map((p) => p.fecha);
  const cifrasDeCerda = cifrasDeLaCerda(camadasPara(vigentes, camada), { servicios, partos });
  return { ...dto, indicadores, destetesDeCamada: camada.destetes, cifrasDeCerda };
}

const desteteDelParto = (camada: CamadasDeLaCerda | undefined, partoId: string | undefined): string | null =>
  camada?.destetes.find((d) => d.partoId === partoId && d.estado === 'vigente')?.fecha ?? null;

/** Lo último que se sabe de la hembra, de lo vigente: los partos anulados no cuentan. */
function eventosParaElEstado(eventos: EventosDeLaHembra, partosVigentes: PartoDto[]): EventosParaElEstado {
  const diagnostico = porFecha(eventos.diagnosticos).at(-1);
  const parto = porFecha(partosVigentes).at(-1);
  const secadas = eventos.lactancias.flatMap((l) => (l.motivoDeCierre === 'secado' && l.hasta ? [l.hasta] : []));
  return {
    ultimoServicio: masReciente(eventos.servicios.map((s) => s.fecha)),
    ultimoDiagnostico: diagnostico ? { fecha: diagnostico.fecha, resultado: diagnostico.resultado } : null,
    ultimoParto: parto
      ? { fecha: parto.fecha, tipo: parto.tipo, sinCrias: eventos.camada !== undefined && parto.criasVivas === 0 }
      : null,
    ultimoDestete: desteteDelParto(eventos.camada, parto?.id),
    ultimoSecado: masReciente(secadas),
  };
}

/**
 * La fecha probable de la última preñez confirmada, mientras la hembra siga preñada (o seca, esperando el parto). Solo
 * cuentan los diagnósticos posteriores al último parto vigente: uno anterior ya se cumplió con ese parto.
 */
export function fechaProbableVigente(
  estado: string,
  diagnosticos: Pick<DiagnosticoDto, 'fecha' | 'resultado' | 'fechaProbableDeParto'>[],
  ultimoParto: string | null,
): string | null {
  if (estado !== 'prenada' && estado !== 'seca') return null;
  const vigentes = diagnosticos.filter(
    (d) => d.resultado === 'prenada' && (ultimoParto === null || d.fecha > ultimoParto),
  );
  const confirmados = porFecha(vigentes);
  return confirmados.at(-1)?.fechaProbableDeParto ?? null;
}

function indicadoresDe(contexto: ContextoDeLaHembra, eventos: EventosDeLaHembra, vigentes: PartoDto[]) {
  return indicadoresDeLaHembra({
    fechaDeNacimiento: contexto.fechaDeNacimiento,
    partos: vigentes.filter((p) => cuentaComoParto(p.tipo)).map((p) => p.fecha),
    servicios: eventos.servicios.map((s) => s.fecha),
    diagnosticos: eventos.diagnosticos,
    ultimaLactancia: porFecha(eventos.lactancias.map((l) => ({ ...l, fecha: l.desde }))).at(-1) ?? null,
    hoy: contexto.hoy,
  });
}

/** Arma lo que ve la pantalla: los eventos, el estado derivado de ellos (no se guarda), la fecha probable y los indicadores. */
export function armarReproduccionDeLaHembra(
  contexto: ContextoDeLaHembra,
  eventos: EventosDeLaHembra,
): ReproduccionDeLaHembraDto {
  const vigentes = eventos.partos.filter((p) => p.estado === 'vigente');
  const estado = estadoReproductivo(eventosParaElEstado(eventos, vigentes));
  const { camada, ...leido } = eventos;
  const ultimoParto = masReciente(vigentes.map((p) => p.fecha));
  const armada: ReproduccionDeLaHembraDto = {
    hembraId: contexto.hembraId,
    estado,
    fechaProbableDeParto: fechaProbableVigente(estado, eventos.diagnosticos, ultimoParto),
    lactanciaVigente: eventos.lactancias.find((l) => l.hasta === null) ?? null,
    ...leido,
    destetesDeCamada: [],
    cifrasDeCerda: null,
    indicadores: indicadoresDe(contexto, eventos, vigentes),
  };
  return camada === undefined ? armada : conCamadas(armada, vigentes, camada);
}
