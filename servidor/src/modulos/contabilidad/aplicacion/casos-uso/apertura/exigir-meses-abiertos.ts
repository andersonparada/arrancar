import { MesesCerradosDesdeLaApertura } from '../../../dominio/errores-de-inicio.js';
import type { PeriodoListado, PeriodosDelCierre } from '../../puertos/puertos-de-cierre.js';
import { nombreDelMes } from '../impresion/formato-de-impresion.js';

const MES_DEL_CIERRE = 13;
const ENCABEZADO = 'No se puede quitar la apertura de la contabilidad: ';

const nombreDe = ({ ejercicio, mes }: PeriodoListado): string =>
  mes === MES_DEL_CIERRE ? `el cierre del ejercicio de ${ejercicio}` : `${nombreDelMes(mes)} de ${ejercicio}`;

const orden = ({ ejercicio, mes }: { ejercicio: number; mes: number }): number => ejercicio * 100 + mes;

/** El mes 13 ya se llama «cierre»: decir además que está cerrado repetiría la palabra. */
const estadoDe = ({ mes }: PeriodoListado): string => (mes === MES_DEL_CIERRE ? 'ya está hecho' : 'está cerrado');

function textoDeCerrados(cerrados: readonly PeriodoListado[]): string {
  const ultimo = cerrados.at(-1)!;
  if (cerrados.length === 1)
    return `${ENCABEZADO}${nombreDe(ultimo)} ${estadoDe(ultimo)} y sus saldos la incluyen. Reábralo en «Cierre de mes» y vuelva a intentarlo.`;
  return (
    `${ENCABEZADO}hay ${cerrados.length} meses cerrados desde que empieza y sus saldos la incluyen. ` +
    `Reábralos en «Cierre de mes», del último al primero, empezando por ${nombreDe(ultimo)}, y vuelva a intentarlo.`
  );
}

const textoDeDefinitivo = (periodo: PeriodoListado): string =>
  `${ENCABEZADO}${nombreDe(periodo)} ya es definitivo porque se imprimió en un libro, y no se puede reabrir. ` +
  'Hable con su contador.';

/** El error con el mes que se nombra: el definitivo más antiguo o, si todos se pueden reabrir, el último cerrado. */
function errorDe(noAbiertos: readonly PeriodoListado[]): MesesCerradosDesdeLaApertura {
  const definitivo = noAbiertos.find(({ estado }) => estado === 'definitivo');
  const { ejercicio, mes, estado } = definitivo ?? noAbiertos.at(-1)!;
  const texto = definitivo ? textoDeDefinitivo(definitivo) : textoDeCerrados(noAbiertos);
  return new MesesCerradosDesdeLaApertura(texto, { ejercicio, mes, estado, cantidad: noAbiertos.length });
}

/**
 * La apertura está en los saldos de todos los meses desde que empieza la contabilidad: no se quita con ninguno cerrado.
 * @throws MesesCerradosDesdeLaApertura
 */
export async function exigirMesesAbiertosDesde(
  periodos: Pick<PeriodosDelCierre, 'listar'>,
  fechaDeInicio: string,
): Promise<void> {
  const desde = orden({ ejercicio: Number(fechaDeInicio.slice(0, 4)), mes: Number(fechaDeInicio.slice(5, 7)) });
  const noAbiertos = (await periodos.listar())
    .filter((periodo) => periodo.estado !== 'abierto' && orden(periodo) >= desde)
    .sort((uno, otro) => orden(uno) - orden(otro));
  if (noAbiertos.length > 0) throw errorDe(noAbiertos);
}
