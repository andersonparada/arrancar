import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_ANIO_ANTERIOR, AVISO_DE_ANIO_ANTERIOR_SIN_ISR } from '../../../dominio/periodo-del-libro.js';
import { nombreDelPeriodo } from '../../../dominio/periodos/nombre-del-periodo.js';
import type { InicioDeLaContabilidad } from '../../puertos/puertos-del-dinero-guardado.js';
import type { SolicitudDeDocumento } from '../../dto/solicitud-de-documento.js';

const DEL_ANIO: readonly string[] = [AVISO_DE_ANIO_ANTERIOR, AVISO_DE_ANIO_ANTERIOR_SIN_ISR];

function avisoDeGastoEnMesCerrado(fechaDeEmision: string, partidaEn: string): string {
  const mes = nombreDelPeriodo(fechaDeEmision);
  const abierto = nombreDelPeriodo(partidaEn).split(' ')[0];
  const cerrado = `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ya está cerrado.`;
  return `${cerrado} El gasto se anotará en ${abierto}. Avise a su contador.`;
}

/** Lo que se le pregunta a Contabilidad sobre el mes de la factura. */
export interface ContabilidadDelMes {
  periodosContables: PeriodosContables;
  inicioDeLaContabilidad: InicioDeLaContabilidad;
}

/** Antes del inicio (o sin él) Contabilidad no lleva el mes: lo da por abierto sin saber si se cerró fuera. */
async function llevaElMes(inicioDeLaContabilidad: InicioDeLaContabilidad, operador: Operador, fecha: string) {
  const inicio = await inicioDeLaContabilidad.fecha(operador);
  return inicio !== null && fecha >= inicio;
}

/**
 * Lo que Contabilidad sabe del mes de la factura reemplaza al aviso del año, que solo suponía: si lo lleva y está
 * abierto, la partida queda en su propio mes y no hay nada que avisar; cerrado, se dice el mes y dónde quedará el gasto
 * (la nota de crédito no es un gasto y se queda como está). Sin Contabilidad, o con un mes anterior a su inicio, no se
 * sabe y el aviso del año se queda.
 */
export async function conElMesCerrado(
  { periodosContables, inicioDeLaContabilidad }: ContabilidadDelMes,
  operador: Operador,
  { solicitud, avisos }: { solicitud: Pick<SolicitudDeDocumento, 'tipo' | 'fechaEmision'>; avisos: string[] },
): Promise<string[]> {
  const { fechaEmision, tipo } = solicitud;
  const { abierta, primerDiaAbierto } = await periodosContables.estadoDe(operador, fechaEmision);
  if (!primerDiaAbierto) return avisos;
  const sinElDelAnio = avisos.filter((aviso) => !DEL_ANIO.includes(aviso));
  if (abierta) return (await llevaElMes(inicioDeLaContabilidad, operador, fechaEmision)) ? sinElDelAnio : avisos;
  if (tipo === 'nota_de_credito') return avisos;
  return [avisoDeGastoEnMesCerrado(fechaEmision, primerDiaAbierto), ...sinElDelAnio];
}
