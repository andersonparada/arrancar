import type { FichaDeAprobacion, JornadasDeLaPlanilla } from '../../servicios/planillas.api';
import type { DatosDeAprobacionConDias, RevisionDeLaPlanilla } from '../../servicios/revision.api';

const LARGO_MINIMO_DEL_MOTIVO = 10;
const LARGO_MAXIMO_DEL_MOTIVO = 300;

/** Qué motivos pide aprobar: los que la ficha encontró y la política de la empresa exige. */
export interface MotivosPedidos {
  bajoMinimo: boolean;
  sinDocumento: boolean;
  /** La empresa deja aprobar con jornadas sin repartir, explicándolo. */
  jornadasSinRepartir: boolean;
  /** Ausente si no se pide: un solo motivo para todos los días sin anotar. */
  diasSinAnotar?: boolean;
  /** Ausente si no se pide: un solo motivo para todas las personas sin IGSS. */
  sinIgss?: boolean;
  /** Ausente si no se pide: un solo motivo para todo lo que se paga de más de aguinaldo o Bono 14. */
  prestacionDeMas?: boolean;
  /** Ausente si no se pide: un solo motivo para todas las personas con datos incompletos. */
  datosIncompletos?: boolean;
  /** Ausente si no se pide: un solo motivo para los promedios de comisiones con historia incompleta. */
  comision?: boolean;
  /** Ausente si no se pide: un solo motivo para los asuetos que todavía no llegan. */
  asuetoPorVenir?: boolean;
}

const pide = (hallazgos: number | undefined, exige: boolean | undefined): boolean =>
  (hallazgos ?? 0) > 0 && exige === true;

/** Con la empresa apagando el motivo, el aviso y la lista quedan igual, pero no se pide. */
const pideJornadas = (jornadas: JornadasDeLaPlanilla | null): boolean =>
  jornadas?.alAprobar === 'avisar' && jornadas.jornadas.some((j) => j.pendiente === 'sin_repartir');

const pideDias = (revision: RevisionDeLaPlanilla | null): true | undefined =>
  (revision?.exigeMotivoDeDias && revision.diasSinAnotar.personas.length > 0) || undefined;

const pideSinIgss = (revision: RevisionDeLaPlanilla | null): true | undefined =>
  (revision?.exigeMotivoSinIgss && revision.personasSinIgss.length > 0) || undefined;

const pidePrestacion = (revision: RevisionDeLaPlanilla | null): true | undefined =>
  (revision?.exigeMotivoPrestacionDeMas && revision.prestacionesDeMas?.some(({ tolerada }) => !tolerada)) || undefined;

const pideDatos = (revision: RevisionDeLaPlanilla | null): true | undefined =>
  (revision?.exigeMotivoDatosIncompletos && (revision.datosIncompletos?.length ?? 0) > 0) || undefined;

const pideComision = (revision: RevisionDeLaPlanilla | null): true | undefined =>
  (revision?.comisionesProvisionales?.length ?? 0) > 0 || undefined;

const pideAsueto = (revision: RevisionDeLaPlanilla | null): true | undefined =>
  (revision?.reglaDeAsuetoPorVenir === 'pedir_motivo' && Boolean(revision.asuetosPorVenir?.length)) || undefined;

export const motivosPedidos = (
  ficha: FichaDeAprobacion | null,
  jornadas: JornadasDeLaPlanilla | null = null,
  revision: RevisionDeLaPlanilla | null = null,
): MotivosPedidos => ({
  diasSinAnotar: pideDias(revision),
  sinIgss: pideSinIgss(revision),
  prestacionDeMas: pidePrestacion(revision),
  datosIncompletos: pideDatos(revision),
  asuetoPorVenir: pideAsueto(revision),
  comision: pideComision(revision),
  jornadasSinRepartir: pideJornadas(jornadas),
  bajoMinimo: pide(ficha?.recibosBajoElMinimo, ficha?.exigeMotivoBajoMinimo),
  sinDocumento: pide(ficha?.recibosSinDocumentoExcedido, ficha?.exigeMotivoSinDocumento),
});

function problemaDelMotivo(texto: string): string | null {
  const largo = texto.trim().length;
  if (largo < LARGO_MINIMO_DEL_MOTIVO) return `Explique el motivo con al menos ${LARGO_MINIMO_DEL_MOTIVO} letras.`;
  if (largo > LARGO_MAXIMO_DEL_MOTIVO) return `El motivo lleva hasta ${LARGO_MAXIMO_DEL_MOTIVO} letras.`;
  return null;
}

export interface EdicionDeAprobacion {
  abierta: boolean;
  motivoBajoMinimo: string;
  motivoSinDocumento: string;
  motivoJornadasSinRepartir: string;
  motivoDiasSinAnotar: string;
  motivoSinIgss: string;
  motivoPrestacionDeMas: string;
  motivoDatosIncompletos: string;
  motivoAsuetoPorVenir: string;
  motivoComision: string;
}

export const aprobacionCerrada = (): EdicionDeAprobacion => ({
  abierta: false,
  motivoBajoMinimo: '',
  motivoSinDocumento: '',
  motivoJornadasSinRepartir: '',
  motivoDiasSinAnotar: '',
  motivoSinIgss: '',
  motivoPrestacionDeMas: '',
  motivoDatosIncompletos: '',
  motivoAsuetoPorVenir: '',
  motivoComision: '',
});

const CAMPOS = [
  ['bajoMinimo', 'motivoBajoMinimo'],
  ['sinDocumento', 'motivoSinDocumento'],
  ['jornadasSinRepartir', 'motivoJornadasSinRepartir'],
  ['diasSinAnotar', 'motivoDiasSinAnotar'],
  ['sinIgss', 'motivoSinIgss'],
  ['prestacionDeMas', 'motivoPrestacionDeMas'],
  ['datosIncompletos', 'motivoDatosIncompletos'],
  ['asuetoPorVenir', 'motivoAsuetoPorVenir'],
  ['comision', 'motivoComision'],
] as const;

/** Los motivos que faltan o son muy cortos, solo de los que la planilla pide. */
export function problemasDeAprobacion(edicion: EdicionDeAprobacion, pedidos: MotivosPedidos): Record<string, string> {
  const problemas: Record<string, string> = {};
  for (const [pedido, campo] of CAMPOS) {
    const problema = pedidos[pedido] ? problemaDelMotivo(edicion[campo]) : null;
    if (problema) problemas[campo] = problema;
  }
  return problemas;
}

const OPCIONALES = [
  ['diasSinAnotar', 'motivoDiasSinAnotar'],
  ['sinIgss', 'motivoSinIgss'],
  ['prestacionDeMas', 'motivoPrestacionDeMas'],
  ['datosIncompletos', 'motivoDatosIncompletos'],
  ['asuetoPorVenir', 'motivoAsuetoPorVenir'],
  ['comision', 'motivoComision'],
] as const;

/** Manda solo los motivos que la planilla pide. */
export function datosDeAprobacion(edicion: EdicionDeAprobacion, pedidos: MotivosPedidos): DatosDeAprobacionConDias {
  const opcionales = OPCIONALES.filter(([pedido]) => pedidos[pedido]).map(([, campo]) => [
    campo,
    edicion[campo].trim(),
  ]);
  return {
    motivoBajoMinimo: pedidos.bajoMinimo ? edicion.motivoBajoMinimo.trim() : null,
    motivoSinDocumento: pedidos.sinDocumento ? edicion.motivoSinDocumento.trim() : null,
    motivoJornadasSinRepartir: pedidos.jornadasSinRepartir ? edicion.motivoJornadasSinRepartir.trim() : null,
    ...Object.fromEntries(opcionales),
  };
}
