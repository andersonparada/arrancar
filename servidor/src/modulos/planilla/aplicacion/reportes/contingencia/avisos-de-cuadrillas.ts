import { motivosDeIntermediario, TEXTOS_DE_MOTIVOS } from '../../../dominio/cuadrillas/avisos-de-cuadrilla.js';
import type { FiltroDeReporte, FilaDeReporte } from '../../dto/reporte.dto.js';
import type {
  ConsultasDeReportesDeCuadrillas,
  ContratistaConJornadas,
  SinRepartirDeUnaCuadrilla,
} from '../../puertos/puertos-de-reportes-de-cuadrillas.js';
import { filaDeHallazgo } from './filas-de-contingencia.js';
import type { Hallazgo, PoliticaDeContingencia } from './hechos-de-contingencia.js';
import { textoDe } from './textos-de-contingencia.js';

/** CT art. 5: la empresa puede responder con el contratista por salarios y prestaciones. */
function posibleIntermediario(contratista: ContratistaConJornadas): Hallazgo[] {
  const motivos = motivosDeIntermediario({ ...contratista, clase: 'contratista' });
  if (motivos.length === 0) return [];
  const detalle = `«${contratista.cuadrilla}»: ${motivos.map((motivo) => TEXTOS_DE_MOTIVOS[motivo]).join('; ')}.`;
  return [
    {
      avisos: ['posible_intermediario'],
      trabajador: null,
      desde: contratista.desde,
      detalle: textoDe('posible_intermediario', detalle),
    },
  ];
}

/** Trabajo hecho que ninguna planilla ha pagado; sin monto, porque no se sabe cuánto hasta repartir. */
const sinRepartir = ({ cuadrilla, desde, jornadas }: SinRepartirDeUnaCuadrilla): Hallazgo => ({
  avisos: ['jornadas_sin_repartir'],
  trabajador: null,
  desde,
  detalle: textoDe('jornadas_sin_repartir', `«${cuadrilla}»: ${jornadas} sin repartir.`),
});

export async function filasDeCuadrillas(
  cuadrillas: ConsultasDeReportesDeCuadrillas,
  filtro: FiltroDeReporte,
  naturalezas: PoliticaDeContingencia['naturalezas'],
): Promise<FilaDeReporte[]> {
  const contratistas = await cuadrillas.contratistasConJornadas(filtro);
  const pendientes = await cuadrillas.sinRepartir(filtro.hasta);
  const hallazgos = [...pendientes.map(sinRepartir), ...contratistas.flatMap(posibleIntermediario)];
  return hallazgos.map((hallazgo) => filaDeHallazgo(hallazgo, naturalezas));
}
