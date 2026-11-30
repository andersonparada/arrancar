import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { ReporteSinAlcanceTotal } from '../../dominio/errores-de-reportes.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import type { DiferenciaDelCuadre } from './puertos-de-reportes.js';
import { REVISIONES_DEL_CUADRE } from './puertos-de-reportes.js';
import { columnaDe, filaDe, type FilaDeReporte, type ReporteDto } from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'cuadre'>;

const COLUMNAS = [
  columnaDe('codigo', 'Código', 'texto'),
  columnaDe('articulo', 'Artículo', 'texto'),
  columnaDe('bodega', 'Bodega', 'texto'),
  columnaDe('lote', 'Lote', 'texto'),
  columnaDe('esperado', 'Según el kardex', 'texto'),
  columnaDe('encontrado', 'Según la caché', 'texto'),
];

const filaDeLaDiferencia = (diferencia: DiferenciaDelCuadre): FilaDeReporte =>
  filaDe(
    {
      codigo: diferencia.articuloCodigo,
      articulo: diferencia.articuloNombre,
      bodega: diferencia.bodegaNombre,
      lote: diferencia.loteCodigo,
      esperado: diferencia.esperado,
      encontrado: diferencia.encontrado,
    },
    diferencia.revision,
  );

/**
 * Cuadre del kardex (§13, R-11): lo que las cachés (`existencias`, `saldos_de_articulos`, capas) dicen contra lo que suman
 * los movimientos. **Debe salir vacío**: es un control técnico para soporte y auditoría. Lee toda la empresa: exige alcance total.
 */
export class ReporteDeCuadreDelKardex implements CasoDeReporte<Record<string, never>> {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws ReporteSinAlcanceTotal si no ve todas las bodegas. */
  async ejecutar(operador: Operador, _filtros: Record<string, never>, vista: VistaDelKardex): Promise<ReporteDto> {
    if (!vista.veTodasLasBodegas) throw new ReporteSinAlcanceTotal('Cuadre del kardex');
    const { unidadDeTrabajo, cuadre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const diferencias = await cuadre.diferencias();
      return {
        clave: 'cuadre-del-kardex',
        titulo: 'Cuadre del kardex',
        encabezado: [{ etiqueta: 'Revisiones', valor: Object.values(REVISIONES_DEL_CUADRE).join('; ') }],
        avisos:
          diferencias.length === 0
            ? ['Todo cuadra: no hay diferencias.']
            : [`Hay ${diferencias.length} ${diferencias.length === 1 ? 'diferencia' : 'diferencias'} por revisar.`],
        columnas: COLUMNAS,
        filas: diferencias.map(filaDeLaDiferencia),
        firmas: [],
      };
    });
  }
}
