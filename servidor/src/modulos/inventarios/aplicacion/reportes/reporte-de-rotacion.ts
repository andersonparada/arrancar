import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { primerDiaDelMes, sumarMeses } from '../../dominio/cierre/meses.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import {
  cocienteConDosDecimales,
  contado,
  DIAS,
  MESES,
  diasDeInventario,
  diasEntre,
  nombreDelTipo,
  siONo,
  textoDeCantidad,
  textoDeDinero,
} from './formatos-de-reporte.js';
import type { MovimientoDeRotacion } from './puertos-de-reportes.js';
import {
  avisosSegunLaVista,
  columnaDe,
  columnaSensible,
  filaDe,
  reporteSegunLaVista,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'rotacion'>;

export interface FiltrosDelReporteDeRotacion {
  desde: string;
  hasta: string;
  bodegaId?: string;
  /** Un artículo con existencia y sin movimiento en tantos meses se marca (por omisión, 6). */
  sinMovimientoMeses?: number;
}

const MESES_SIN_MOVIMIENTO = 6;

const COLUMNAS = [
  columnaDe('codigo', 'Código', 'texto'),
  columnaDe('articulo', 'Artículo', 'texto'),
  columnaDe('tipo', 'Tipo', 'texto'),
  columnaDe('existenciaMedia', 'Existencia media', 'cantidad'),
  columnaDe('salidas', 'Salidas del período', 'cantidad'),
  columnaSensible('costoDeLasSalidas', 'Costo de las salidas', 'dinero'),
  columnaDe('rotacion', 'Rotación (veces)', 'texto'),
  columnaDe('diasDeInventario', 'Días de inventario', 'entero'),
  columnaDe('ultimoMovimiento', 'Último movimiento', 'fecha'),
  columnaDe('sinMovimiento', 'Sin movimiento', 'texto'),
];

function filaDelArticulo(movimiento: MovimientoDeRotacion, dias: number, limiteSinMovimiento: string): FilaDeReporte {
  const media = (movimiento.existenciaInicial + movimiento.existenciaFinal) / 2n;
  const sinMovimiento =
    movimiento.existenciaFinal > 0n &&
    (movimiento.ultimoMovimiento === null || movimiento.ultimoMovimiento < limiteSinMovimiento);
  return filaDe({
    codigo: movimiento.articuloCodigo,
    articulo: movimiento.articuloNombre,
    tipo: nombreDelTipo(movimiento.tipoDeInventario),
    existenciaMedia: textoDeCantidad(media),
    salidas: textoDeCantidad(movimiento.salidas),
    costoDeLasSalidas: textoDeDinero(movimiento.costoDeLasSalidas),
    rotacion: media > 0n && movimiento.salidas >= 0n ? cocienteConDosDecimales(movimiento.salidas, media) : null,
    diasDeInventario: diasDeInventario(media, movimiento.salidas, dias),
    ultimoMovimiento: movimiento.ultimoMovimiento,
    sinMovimiento: siONo(sinMovimiento),
  });
}

/**
 * Rotación y obsolescencia (§13), apoyo al valor neto realizable: las salidas del período entre la existencia media
 * (la del inicio y la del final), los días de inventario y los artículos con existencia sin movimiento en N meses.
 */
export class ReporteDeRotacion implements CasoDeReporte<FiltrosDelReporteDeRotacion> {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, filtros: FiltrosDelReporteDeRotacion, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo, rotacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      reporteSegunLaVista(
        armar(
          filtros,
          await rotacion.movimientosDelPeriodo({
            ...filtros,
            conTraslados: filtros.bodegaId !== undefined || !vista.veTodasLasBodegas,
          }),
          vista,
        ),
        vista,
      ),
    );
  }
}

function armar(
  filtros: FiltrosDelReporteDeRotacion,
  movimientos: readonly MovimientoDeRotacion[],
  vista: VistaDelKardex,
): ReporteDto {
  const meses = filtros.sinMovimientoMeses ?? MESES_SIN_MOVIMIENTO;
  const dias = diasEntre(filtros.desde, filtros.hasta);
  const limite = sumarMeses(primerDiaDelMes(filtros.hasta), -meses);
  return {
    clave: 'rotacion',
    titulo: 'Rotación y obsolescencia',
    encabezado: [
      { etiqueta: 'Período', valor: `${filtros.desde} al ${filtros.hasta} (${contado(dias, DIAS)})` },
      { etiqueta: 'Sin movimiento desde', valor: `${limite} (${contado(meses, MESES)})` },
    ],
    avisos: avisosSegunLaVista(vista, [
      'Las salidas son las ventas, los consumos y las salidas especiales, menos lo devuelto; los traslados, los ajustes y las devoluciones a proveedor no cuentan.',
    ]),
    columnas: COLUMNAS,
    filas: movimientos.map((movimiento) => filaDelArticulo(movimiento, dias, limite)),
    firmas: [],
  };
}
