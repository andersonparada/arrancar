import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FilaDeReporte } from '../../dto/reporte.dto.js';
import { diasMaximosDelContratoVerbal } from '../../casos-uso/trabajadores/avisos-de-la-ficha.js';
import type { FiltroDeLectura, FuentesDeReporte } from '../definicion-de-reporte.js';
import { hallazgosDeRetiros } from '../retiros-abiertos.js';
import { filasDeCuadrillas } from './avisos-de-cuadrillas.js';
import { cuotasDeLaEmpresaNoInscrita, cuotasDeQuienNoTieneIgss } from './cuotas-omitidas.js';
import { filaConNaturaleza, filaDeHallazgo } from './filas-de-contingencia.js';
import { hallazgosDeLasPersonas } from './avisos-de-personas.js';
import type { Hallazgo, PoliticaDeContingencia } from './hechos-de-contingencia.js';
import { TEXTOS_DE_CONTINGENCIA } from './textos-de-contingencia.js';
import type { AvisoDeContingencia } from '../../../dominio/contingencia-laboral.js';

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

/** Lo que dicen las reglas del dominio de cada persona y, con permiso de ver pagos, los retiros de efectivo sin entregar. */
async function hallazgosDelCorte(
  fuentes: FuentesDeReporte,
  filtro: FiltroDeLectura,
  politica: PoliticaDeContingencia,
): Promise<Hallazgo[]> {
  const personas = await fuentes.consultas.personasParaContingencia(filtro.hasta);
  const diasMaxContratoVerbal = await diasMaximosDelContratoVerbal(fuentes.cifras, filtro.hasta);
  const deLasPersonas = hallazgosDeLasPersonas(personas, {
    desde: filtro.desde,
    corte: filtro.hasta,
    diasMaxContratoVerbal,
    politica,
  });
  if (!filtro.verPagos) return deLasPersonas;
  const retiros = await fuentes.consultas.retirosAbiertos(filtro);
  return [...deLasPersonas, ...hallazgosDeRetiros(retiros, politica.diasParaAvisoDeRetiro)];
}

/** Lo que los descuentos le quedaron debiendo (o por tomar) a quien ya se fue, con su naturaleza. */
async function filasDeDescuentos(
  fuentes: FuentesDeReporte,
  filtro: FiltroDeLectura,
  { naturalezas }: PoliticaDeContingencia,
): Promise<FilaDeReporte[]> {
  const filas = await fuentes.consultas.deudasDeDescuentosDeQuienSeFue(filtro);
  return filas.map((fila) => {
    const detalle = TEXTOS_DE_CONTINGENCIA[String(fila['aviso']) as AvisoDeContingencia];
    return filaConNaturaleza({ ...fila, detalle }, { naturalezas });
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
  filtro: FiltroDeLectura,
): Promise<FilaDeReporte[]> {
  const politica = await fuentes.politicaDeContingencia.leer(operador);
  const { consultas } = fuentes;
  const recibos = await consultas.recibosSinCotizar(filtro);
  const delSql = await consultas.contingenciaDePlanilla(filtro, {
    provisionar: politica.cuotasOmitidas === 'provisionar',
    diasSinDpiPorAnio: politica.diasSinDpiPorAnio,
  });
  const hallazgos = await hallazgosDelCorte(fuentes, filtro, politica);
  const cuotas = cuotasDeQuienNoTieneIgss(recibos);
  const porDescuentos = await filasDeDescuentos(fuentes, filtro, politica);
  return [
    ...(await filasDeCuadrillas(fuentes.cuadrillas, filtro, politica.naturalezas)),
    ...filasDeLaPlanilla(delSql, { cuotas, empresa: cuotasDeLaEmpresaNoInscrita(recibos), politica }),
    ...hallazgos.map((hallazgo) => filaDeHallazgo(hallazgo, politica.naturalezas)),
    ...porDescuentos,
  ];
}
