import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CierreDelAnio, RevisionDelAnio } from '../servicios/ejercicios.api';
import type { ClaveDePeriodo, Periodo } from '../servicios/periodos.api';
import { enLista } from './arreglos-del-anio';
import { MES_DE_CIERRE, nombreDelPeriodo } from './logica-de-cierre';

export const TEXTO_DE_LA_TARJETA =
  'Al terminar el año se deja lista la ganancia o pérdida y se empieza el nuevo en cero. Hágalo cuando su contador ' +
  'haya revisado los números y antes de declarar el impuesto sobre la renta.';

/** Desde febrero se recuerda el plazo de los libros; `hoy` es `AAAA-MM-DD`. */
export function recordatorioDeLibros(ejercicio: number, hoy: string): string {
  if (hoy < `${ejercicio + 1}-02-01`) return '';
  if (hoy > `${ejercicio + 1}-03-31`)
    return `El año ${ejercicio} sigue sin cerrar y los libros ya van atrasados: ciérrelo cuanto antes.`;
  return `Cierre ${ejercicio} antes del 31 de marzo para no atrasar los libros.`;
}

const monto = (valor: string): string => formatearMonto(Math.abs(Number(valor)));

const esPerdida = (revision: RevisionDelAnio): boolean =>
  revision.cifras.some(({ etiqueta }) => etiqueta === 'Pérdida del año');

function aCapital({ retiros, cambio }: NonNullable<RevisionDelAnio['enCapital']>): string {
  const retiro = Number(retiros) > 0 ? `Usted retiró ${monto(retiros)}. ` : '';
  const efecto =
    Number(cambio) === 0
      ? 'Su capital queda igual'
      : `Su capital ${Number(cambio) > 0 ? 'sube' : 'baja'} ${monto(cambio)}`;
  return `${retiro}${efecto}. Así lo definió en Enlaces contables.`;
}

const valorDe = (revision: RevisionDelAnio, clave: string): number =>
  Number(revision.cifras.find((cifra) => cifra.clave === clave)?.valor ?? 0);

/** El año no dejó ganancia ni pérdida: no se anuncia un traslado que no habrá. */
function sinResultado(revision: RevisionDelAnio): string {
  const nada = 'No hay ganancia ni pérdida que trasladar.';
  if (valorDe(revision, 'resultado_de_anios_anteriores') === 0) return nada;
  return 'Este año no deja ganancia ni pérdida. Lo de años anteriores irá a Resultados acumulados.';
}

/** A dónde va la ganancia o pérdida (§9): se dice siempre. */
export function fraseDelDestino(revision: RevisionDelAnio): string {
  if (revision.enCapital) return aCapital(revision.enCapital);
  if (revision.destino === null) return '';
  const hayResultado = revision.cifras.some(({ clave }) => clave === 'resultado');
  if (hayResultado && valorDe(revision, 'resultado') === 0) return sinResultado(revision);
  const perdida = esPerdida(revision);
  const va = `La ${perdida ? 'pérdida' : 'ganancia'} irá a Resultados acumulados.`;
  if (revision.tipoDePersona !== 'individual') return va;
  return `${va} Si la quiere en su capital, elija la cuenta en Enlaces contables.`;
}

/** En un año ya cerrado: a dónde fue la ganancia o pérdida; vacío si no dejó ninguna o no se sabe. */
export function adondeFue({ destino, resultado }: Pick<CierreDelAnio, 'destino' | 'resultado'>): string {
  if (destino === null || (resultado !== null && Number(resultado) === 0)) return '';
  const perdida = Number(resultado) < 0;
  const que = resultado === null ? 'El resultado' : perdida ? 'La pérdida' : 'La ganancia';
  if (destino === 'resultados_acumulados') return `${que} pasó a Resultados acumulados.`;
  return perdida ? 'La pérdida se descontó de su capital.' : `${que} pasó a su capital.`;
}

export const textoDeConfirmacionDelAnio = (revision: RevisionDelAnio): string => {
  const { ejercicio } = revision;
  const resultado = revision.cifras.find(({ clave }) => clave === 'resultado');
  return [
    resultado ? `${resultado.etiqueta}: ${formatearMonto(resultado.valor)}. ${fraseDelDestino(revision)}` : '',
    `Se cierra ${ejercicio} y no se podrán registrar partidas de ese año.`,
    `Si aparece algo, puede reabrirlo con un motivo. Si para entonces ya cerró meses de ${ejercicio + 1}, ` +
      'reábralos antes, uno por uno, del más reciente hacia atrás. Lo que ya se imprimió en definitivo no se reabre.',
  ]
    .filter(Boolean)
    .join('\n\n');
};

export const textoDeReaperturaDelAnio = (ejercicio: number): string =>
  `Se deshace el cierre de ${ejercicio} y tendrá que cerrarlo otra vez. Si ya presentó la declaración anual del ` +
  'impuesto sobre la renta, consulte a su contador antes: quizá deba rectificarla.';

/** El orden de los períodos: el año y, dentro de él, el mes (el 13 va al final). */
const orden = ({ ejercicio, mes }: ClaveDePeriodo): number => ejercicio * 100 + mes;

export interface PasosParaReabrir {
  /** Los que hay que reabrir antes, del más reciente al más antiguo. */
  antes: ClaveDePeriodo[];
  /** Si alguno ya es definitivo (impreso), no se puede llegar. */
  definitivo: ClaveDePeriodo | null;
}

/** Se reabre mes a mes: qué hay cerrado después del cierre de ese año. Si el propio cierre ya es definitivo, nada. */
export function pasosParaReabrir(periodos: readonly Periodo[], ejercicio: number): PasosParaReabrir {
  const limite = orden({ ejercicio, mes: MES_DE_CIERRE });
  const elCierre = periodos.find((p) => orden(p) === limite);
  if (elCierre?.estado === 'definitivo') return { antes: [], definitivo: elCierre };
  const despues = periodos
    .filter((p) => orden(p) > limite && p.estado !== 'abierto')
    .sort((a, b) => orden(b) - orden(a));
  return { antes: despues, definitivo: despues.find((p) => p.estado === 'definitivo') ?? null };
}

/**
 * Lo que se dice de un año cerrado que todavía no se puede reabrir; vacío si no hay nada antes. Que ya es definitivo se
 * dice a cualquiera; los pasos para reabrirlo, solo a quien puede.
 */
export function comoReabrir(pasos: PasosParaReabrir, ejercicio: number, puedeReabrir: boolean): string {
  if (pasos.definitivo?.ejercicio === ejercicio)
    return (
      `${ejercicio} ya se imprimió en definitivo y no se reabre: lo que falte se corrige en el año abierto, ` +
      'contra Ajustes de ejercicios anteriores.'
    );
  if (pasos.definitivo)
    return `No se puede reabrir ${ejercicio}: ${nombreDelPeriodo(pasos.definitivo).toLowerCase()} ya se imprimió en definitivo.`;
  if (!puedeReabrir || pasos.antes.length === 0) return '';
  const lista = enLista(pasos.antes.map((p) => nombreDelPeriodo(p).toLowerCase()));
  return (
    `Para reabrir ${ejercicio} reabra antes, uno por uno y en este orden, lo que cerró después: ${lista}. ` +
    'Se hace en Cierre de mes.'
  );
}
