import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_ANIO_ANTERIOR, AVISO_DE_ANIO_ANTERIOR_SIN_ISR } from '../../../dominio/periodo-del-libro.js';
import { nombreDelPeriodo } from '../../../dominio/periodos/nombre-del-periodo.js';
import type { SolicitudDeDocumento } from '../../dto/solicitud-de-documento.js';

const DEL_ANIO: readonly string[] = [AVISO_DE_ANIO_ANTERIOR, AVISO_DE_ANIO_ANTERIOR_SIN_ISR];

function avisoDeGastoEnMesCerrado(fechaDeEmision: string, partidaEn: string): string {
  const mes = nombreDelPeriodo(fechaDeEmision);
  const abierto = nombreDelPeriodo(partidaEn).split(' ')[0];
  const cerrado = `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ya está cerrado.`;
  return `${cerrado} El gasto se anotará en ${abierto}. Avise a su contador.`;
}

/**
 * Con el mes de la factura ya cerrado en Contabilidad se dice el mes y dónde quedará el gasto, en lugar del aviso del
 * año, que solo suponía. La nota de crédito no es un gasto y se queda como está.
 */
export async function conElMesCerrado(
  periodos: PeriodosContables,
  operador: Operador,
  { solicitud, avisos }: { solicitud: Pick<SolicitudDeDocumento, 'tipo' | 'fechaEmision'>; avisos: string[] },
): Promise<string[]> {
  if (solicitud.tipo === 'nota_de_credito') return avisos;
  const estado = await periodos.estadoDe(operador, solicitud.fechaEmision);
  if (estado.abierta || !estado.primerDiaAbierto) return avisos;
  const cerrado = avisoDeGastoEnMesCerrado(solicitud.fechaEmision, estado.primerDiaAbierto);
  return [cerrado, ...avisos.filter((aviso) => !DEL_ANIO.includes(aviso))];
}
