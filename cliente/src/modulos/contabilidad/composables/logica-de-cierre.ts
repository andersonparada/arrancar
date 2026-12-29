import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  CifraDeCierre,
  ClaveDePeriodo,
  Hallazgo,
  Periodo,
  RegeneracionRealizada,
  ResultadoDeReproceso,
} from '../servicios/periodos.api';

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/** El período 13 no es un mes: es el cierre del ejercicio. */
export const MES_DE_CIERRE = 13;

/** «Marzo 2026»; el período 13, «Cierre del ejercicio 2026». */
export function nombreDelPeriodo({ ejercicio, mes }: ClaveDePeriodo): string {
  if (mes === MES_DE_CIERRE) return `Cierre del ejercicio ${ejercicio}`;
  const nombre = MESES[mes - 1];
  return nombre ? `${nombre} ${ejercicio}` : `${mes}/${ejercicio}`;
}

export const mismoPeriodo = (a: ClaveDePeriodo | null, b: ClaveDePeriodo | null): boolean =>
  !!a && !!b && a.ejercicio === b.ejercicio && a.mes === b.mes;

/** Los períodos del más reciente al más antiguo. */
export const periodosRecientesPrimero = (periodos: readonly Periodo[]): Periodo[] =>
  [...periodos].sort((a, b) => b.ejercicio - a.ejercicio || b.mes - a.mes);

/** Los períodos agrupados por ejercicio, el más reciente primero. */
export function agruparPorEjercicio(periodos: readonly Periodo[]): { ejercicio: number; periodos: Periodo[] }[] {
  const grupos = new Map<number, Periodo[]>();
  for (const periodo of periodosRecientesPrimero(periodos)) {
    grupos.set(periodo.ejercicio, [...(grupos.get(periodo.ejercicio) ?? []), periodo]);
  }
  return [...grupos].map(([ejercicio, lista]) => ({ ejercicio, periodos: lista }));
}

/** Lo que dice la insignia de un período; el abierto no lleva (es lo normal). */
export function insigniaDePeriodo(periodo: Periodo): string | undefined {
  if (periodo.estado === 'definitivo') return 'Definitivo';
  if (periodo.estado === 'cerrado') return 'Cerrado';
  return periodo.vecesReabierto > 0 ? 'Reabierto' : undefined;
}

/** Los datos de la tarjeta de un período. */
export function detallesDePeriodo(periodo: Periodo): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (periodo.cerradoEn && periodo.estado !== 'abierto') {
    detalles.push({ etiqueta: 'Cerrado', valor: formatearFechaHora(periodo.cerradoEn) });
  }
  if (periodo.vecesReabierto > 0) {
    detalles.push({
      etiqueta: 'Reabierto',
      valor: `${periodo.vecesReabierto} ${periodo.vecesReabierto === 1 ? 'vez' : 'veces'}`,
    });
  }
  if (periodo.definitivoPor) {
    const motivo = periodo.definitivoPor === 'impresion' ? 'Diario impreso' : 'Cierre del ejercicio';
    detalles.push({ etiqueta: 'Definitivo por', valor: motivo });
  }
  if (periodo.motivoDeCierre)
    detalles.push({ etiqueta: 'Motivo de cierre', valor: periodo.motivoDeCierre, largo: true });
  return detalles;
}

/** Lo que impide ofrecer «Reabrir»: solo el último cerrado y nunca uno definitivo. */
export const puedeReabrirse = (periodo: Periodo, ultimoCerrado: ClaveDePeriodo | null): boolean =>
  periodo.estado === 'cerrado' && periodo.definitivoPor === null && mismoPeriodo(periodo, ultimoCerrado);

/** Los hallazgos que piden motivo van primero. */
export const hallazgosOrdenados = (hallazgos: readonly Hallazgo[]): Hallazgo[] =>
  [...hallazgos].sort((a, b) => Number(b.nivel === 'pide_motivo') - Number(a.nivel === 'pide_motivo'));

export function contarHallazgos(hallazgos: readonly Hallazgo[]): { pidenMotivo: number; avisos: number } {
  const pidenMotivo = hallazgos.filter(({ nivel }) => nivel === 'pide_motivo').length;
  return { pidenMotivo, avisos: hallazgos.length - pidenMotivo };
}

/** El motivo que proponen los hallazgos, sin repetir; vacío si ninguno propone. */
export const motivoPropuesto = (hallazgos: readonly Hallazgo[]): string =>
  [...new Set(hallazgos.flatMap((hallazgo) => hallazgo.motivoPropuesto ?? []))].join(' ').slice(0, 500);

/** Las cifras de dinero llevan `total_` en su clave; las demás son conteos. */
export const valorDeCifra = (cifra: CifraDeCierre): string =>
  cifra.clave.startsWith('total_') ? formatearMonto(cifra.valor) : cifra.valor;

/** Si se puede enviar el cierre: sin motivo solo cuando la revisión no lo pide. */
export const motivoCompleto = (exigeMotivo: boolean, motivo: string): boolean =>
  !exigeMotivo || motivo.trim().length > 0;

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que el reproceso previo a la revisión hizo; vacío si no hubo nada que hacer. */
export function resumenDelReproceso(reproceso: ResultadoDeReproceso): string {
  const partes: string[] = [];
  if (reproceso.contabilizados > 0)
    partes.push(`se contabilizaron ${plural(reproceso.contabilizados, 'hecho pendiente', 'hechos pendientes')}`);
  if (reproceso.conError > 0) {
    const cuantos = plural(
      reproceso.conError,
      'hecho de este mes o de antes sigue',
      'hechos de este mes o de antes siguen',
    );
    partes.push(`${cuantos} con error`);
  }
  const frase = partes.length === 0 ? '' : `Al revisar, ${partes.join(' y ')}.`;
  return [frase, avisoDePosteriores(reproceso.conErrorPosteriores ?? 0)].filter(Boolean).join(' ');
}

/** Los errores de meses posteriores no cuentan en este cierre, pero tampoco se esconden. */
function avisoDePosteriores(cuantos: number): string {
  if (cuantos === 0) return '';
  const hechos = plural(cuantos, 'hecho de un mes posterior sigue', 'hechos de meses posteriores siguen');
  return `Aparte, ${hechos} con error: no entran en este cierre; véalos en «Hechos sin partida».`;
}

/** Qué va a pasar al cerrar, para la confirmación. */
export function resumenDeCierre(clave: ClaveDePeriodo, hallazgos: readonly Hallazgo[]): string {
  const { avisos, pidenMotivo } = contarHallazgos(hallazgos);
  const base = `Al cerrar ${nombreDelPeriodo(clave)} se guardan los saldos del mes por cuenta y las partidas reciben su número de Diario en orden de fecha. No se podrán registrar partidas con fecha de ese mes.`;
  const extra = pidenMotivo + avisos > 0 ? ' Los hallazgos de arriba quedan guardados con el cierre.' : '';
  return `${base}${extra} Si hace falta, el último mes cerrado se puede reabrir con un motivo.`;
}

export const textoDeReapertura = (clave: ClaveDePeriodo): string =>
  `${nombreDelPeriodo(clave)} vuelve a quedar abierto: se borran sus saldos y los números de Diario que recibió, y se numeran de nuevo al cerrarlo otra vez. Solo se puede reabrir el último mes cerrado: para corregir uno más antiguo, reabra mes a mes, del más reciente hacia atrás, hasta llegar a él.`;

export const textoDeRegeneracion = (clave: ClaveDePeriodo): string =>
  `Se anulan las partidas automáticas contabilizadas de ${nombreDelPeriodo(clave)}, sus hechos vuelven a pendientes y se contabilizan de nuevo con los enlaces de hoy. Las aperturas y las partidas escritas a mano no se tocan.`;

/** El aviso de lo que dejó regenerar. */
export function resultadoDeRegeneracion(resultado: RegeneracionRealizada): string {
  const anuladas = plural(resultado.anuladas, 'partida automática anulada', 'partidas automáticas anuladas');
  const nuevas = plural(resultado.reproceso.contabilizados, 'hecho contabilizado', 'hechos contabilizados');
  const error =
    resultado.reproceso.conError > 0 ? `; ${plural(resultado.reproceso.conError, 'sigue', 'siguen')} con error` : '';
  return `${nombreDelPeriodo(resultado)} regenerado: ${anuladas} y ${nuevas}${error}.`;
}

/** Un mes se puede cerrar solo cuando ya pasó su último día; `hoy` es `AAAA-MM-DD`. El período 13 termina el 31 de diciembre. */
export function mesTerminado({ ejercicio, mes }: ClaveDePeriodo, hoy: string): boolean {
  const anio = Number(hoy.slice(0, 4));
  const delCalendario = Math.min(mes, 12);
  return ejercicio < anio || (ejercicio === anio && mes < MES_DE_CIERRE && delCalendario < Number(hoy.slice(5, 7)));
}

/** Los códigos con los que vale volver a revisar: algo cambió y la lista vigente sirve; con otros, lo que se ve ya no vale. */
const CODIGOS_PARA_REVISAR_DE_NUEVO = ['revision_cambio', 'motivo_de_cierre_requerido'];

export const debeRevisarseDeNuevo = (codigo: string | undefined): boolean =>
  !!codigo && CODIGOS_PARA_REVISAR_DE_NUEVO.includes(codigo);
