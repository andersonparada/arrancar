import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { OperacionesPorRevisar } from '../aplicacion/casos-uso/operaciones-por-revisar.js';
import { ReporteDelDiferencial } from '../aplicacion/casos-uso/reporte-del-diferencial.js';
import {
  aFilasExportadasDeDiferencial,
  columnasDelDiferencial,
  NOTAS_DEL_DIFERENCIAL,
  type FilaExportadaDeDiferencial,
} from '../http/diferencial.columnas.js';
import { DiferencialControlador } from '../http/diferencial.controlador.js';
import type { FiltroDelDiferencialSolicitado } from '../http/diferencial.esquemas-http.js';
import { rutasDelDiferencial } from '../http/diferencial.rutas.js';
import {
  MetodoEnConfiguracion,
  PreguntasEnMediador,
  RegimenEnMediador,
  TiposDelDiaEnElNucleo,
} from '../infraestructura/vecinos-del-diferencial.js';

/** Exporta el reporte con el mismo filtro que la pantalla; nunca se importa (es reporte). */
function intercambioDelReporte(reporte: ReporteDelDiferencial) {
  return crearIntercambio<FilaExportadaDeDiferencial, never, FiltroDelDiferencialSolicitado>({
    nombre: 'Diferencial cambiario',
    columnas: columnasDelDiferencial,
    validar: () => ({ errores: [] }),
    listar: async (operador, filtro) =>
      filtro ? aFilasExportadasDeDiferencial(await reporte.ejecutar(operador, filtro)) : [],
    soloExportar: true,
    notasDeInstrucciones: NOTAS_DEL_DIFERENCIAL,
    crear: () => {
      throw new Error('El reporte del diferencial no se importa.');
    },
  });
}

/** Raíz de composición del diferencial cambiario: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeDiferencial() {
  const preguntas = new PreguntasEnMediador();
  const tipos = new TiposDelDiaEnElNucleo();
  const reporte = new ReporteDelDiferencial({
    preguntas,
    tipos,
    regimen: new RegimenEnMediador(),
    metodo: new MetodoEnConfiguracion(),
  });
  const porRevisar = new OperacionesPorRevisar({ preguntas, tipos });
  return rutasDelDiferencial(new DiferencialControlador({ reporte, porRevisar }), intercambioDelReporte(reporte));
}
