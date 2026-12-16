import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FilaDeReporte, FiltroDeReporte } from '../../dto/reporte.dto.js';
import { diasMaximosDelContratoVerbal } from '../../casos-uso/trabajadores/avisos-de-la-ficha.js';
import type { FuentesDeReporte } from '../definicion-de-reporte.js';
import { cuotasDeLaEmpresaNoInscrita, cuotasDeQuienNoTieneIgss } from './cuotas-omitidas.js';
import { filaConNaturaleza, filaDeHallazgo } from './filas-de-contingencia.js';
import { hallazgosDeLasPersonas } from './avisos-de-personas.js';
import type { PoliticaDeContingencia } from './hechos-de-contingencia.js';

/** Las filas de SQL con la cuota que les toca (quien no tiene IGSS, o la empresa sin inscribir) y su naturaleza. */
function filasDeLaPlanilla(
  filas: FilaDeReporte[],
  datos: { cuotas: ReturnType<typeof cuotasDeQuienNoTieneIgss>; empresa: number; politica: PoliticaDeContingencia },
): FilaDeReporte[] {
  const { cuotas, empresa, politica } = datos;
  return filas.map((fila) => {
    const centavos =
      fila['aviso'] === 'empresa_no_inscrita'
        ? empresa
        : fila['aviso'] === 'trabajador_sin_igss'
          ? cuotas.get(String(fila['trabajadorId']))
          : undefined;
    return filaConNaturaleza(fila, { naturalezas: politica.naturalezas, centavos });
  });
}

/**
 * Las filas de la contingencia laboral al corte `hasta`: lo que sale de los datos de la planilla (con las cuotas que se
 * habrían pagado, calculadas como la provisión de C16) y lo que dicen las reglas del dominio de cada persona. Es un saldo
 * a la fecha de corte, no lo que pasó en el período (salvo las terminaciones y los avisos de los recibos del período).
 */
export async function leerContingencia(
  fuentes: FuentesDeReporte,
  operador: Operador,
  filtro: FiltroDeReporte,
): Promise<FilaDeReporte[]> {
  const politica = await fuentes.politicaDeContingencia.leer(operador);
  const { consultas } = fuentes;
  const provisionar = politica.cuotasOmitidas === 'provisionar';
  const recibos = await consultas.recibosSinCotizar(filtro);
  const delSql = await consultas.contingenciaDePlanilla(filtro, { provisionar });
  const personas = await consultas.personasParaContingencia(filtro.hasta);
  const diasMaxContratoVerbal = await diasMaximosDelContratoVerbal(fuentes.cifras, filtro.hasta);
  const hallazgos = hallazgosDeLasPersonas(personas, {
    desde: filtro.desde,
    corte: filtro.hasta,
    diasMaxContratoVerbal,
    politica,
  });
  const cuotas = cuotasDeQuienNoTieneIgss(recibos);
  return [
    ...filasDeLaPlanilla(delSql, { cuotas, empresa: cuotasDeLaEmpresaNoInscrita(recibos), politica }),
    ...hallazgos.map((hallazgo) => filaDeHallazgo(hallazgo, politica.naturalezas)),
  ];
}
