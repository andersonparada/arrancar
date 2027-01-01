import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { ETIQUETA_DE_ESTADO_DE_AJUSTE, etiquetaDe } from '../../dominio/etiquetas-de-reportes.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import { cocienteConDosDecimales, textoDeCantidad, textoDeDinero } from './formatos-de-reporte.js';
import type { FaltanteEnConteo, FiltrosDePeriodo } from './puertos-de-reportes.js';
import {
  avisosSegunLaVista,
  columnaDe,
  columnaSensible,
  filaDe,
  reporteSegunLaVista,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'faltantesEnConteos'>;

export const AVISO_DE_CALCULO_AL_MOMENTO =
  'Lo vendido se calcula al abrir el reporte: una venta anulada después puede cambiarlo.';

const COLUMNAS = [
  columnaDe('bodega', 'Bodega', 'texto'),
  columnaDe('codigo', 'Código', 'texto'),
  columnaDe('articulo', 'Artículo', 'texto'),
  columnaDe('unidad', 'Unidad', 'texto'),
  columnaDe('anterior', 'Conteo anterior', 'entero'),
  columnaDe('fechaAnterior', 'Fecha anterior', 'fecha'),
  columnaDe('conteo', 'Este conteo', 'entero'),
  columnaDe('fecha', 'Fecha', 'fecha'),
  columnaDe('vendido', 'Vendido', 'cantidad'),
  columnaDe('falto', 'Faltó', 'cantidad'),
  columnaDe('porcentaje', 'Faltó sobre lo vendido', 'texto'),
  columnaDe('estado', 'Ajuste', 'texto'),
  columnaSensible('costo', 'Costo de lo que faltó', 'dinero'),
];

/** «2.12 %», o por qué no hay porcentaje. */
export function porcentajeDeFaltante({ anterior, vendido, falto }: FaltanteEnConteo): string {
  if (!anterior) return 'Sin conteo anterior';
  if (vendido === 0n) return 'Sin ventas';
  return `${cocienteConDosDecimales(falto * 100n, vendido)} %`;
}

const estadoDe = ({ estadoDelAjuste }: FaltanteEnConteo): string =>
  estadoDelAjuste ? etiquetaDe(ETIQUETA_DE_ESTADO_DE_AJUSTE, estadoDelAjuste) : 'Sin ajuste';

const filaDelFaltante = (faltante: FaltanteEnConteo): FilaDeReporte =>
  filaDe({
    bodega: faltante.bodegaNombre,
    codigo: faltante.articuloCodigo,
    articulo: faltante.articuloNombre,
    unidad: faltante.unidadNombre,
    anterior: faltante.anterior?.numero ?? null,
    fechaAnterior: faltante.anterior?.fecha ?? null,
    conteo: faltante.conteo.numero,
    fecha: faltante.conteo.fecha,
    vendido: faltante.anterior ? textoDeCantidad(faltante.vendido) : null,
    falto: textoDeCantidad(faltante.falto),
    porcentaje: porcentajeDeFaltante(faltante),
    estado: estadoDe(faltante),
    costo: faltante.costo === null ? null : textoDeDinero(faltante.costo),
  });

/**
 * «Lo que faltó en los conteos» (INV-MERMA §9): por conteo cerrado y artículo, lo vendido desde el conteo anterior, lo
 * que faltó y su porcentaje. Solo informa; no suma unidades distintas. Los montos, solo a quien ve costos.
 */
export class ReporteDeFaltantesEnConteos implements CasoDeReporte<FiltrosDePeriodo> {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, filtros: FiltrosDePeriodo, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => reporteSegunLaVista(await this.armar(filtros, vista), vista));
  }

  private async armar(filtros: FiltrosDePeriodo, vista: VistaDelKardex): Promise<ReporteDto> {
    const { faltantesEnConteos } = this.dependencias;
    return {
      clave: 'faltantes-en-conteos',
      titulo: 'Lo que faltó en los conteos',
      encabezado: [{ etiqueta: 'Conteos del', valor: `${filtros.desde} al ${filtros.hasta}` }],
      avisos: avisosSegunLaVista(vista, [AVISO_DE_CALCULO_AL_MOMENTO]),
      columnas: COLUMNAS,
      filas: (await faltantesEnConteos.faltantesEnConteos(filtros)).map(filaDelFaltante),
      firmas: [],
    };
  }
}
