import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { ETIQUETA_DE_CLASE_DE_DOCUMENTO, etiquetaDe } from '../../dominio/etiquetas-de-reportes.js';
import type { KardexDelArticulo } from '../casos-uso/movimientos/kardex-del-articulo.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { KardexDelArticuloDto, RenglonDeKardexDto } from '../dto/existencia.dto.js';
import type { CasoDeReporte } from './dependencias-de-reportes.js';
import {
  avisosSegunLaVista,
  columnaDe,
  columnaSensible,
  filaDe,
  reporteSegunLaVista,
  type ReporteDto,
} from './reporte.js';

export interface FiltrosDelReporteDeKardex {
  articuloId: string;
  bodegaId?: string;
  desde?: string;
  hasta?: string;
}

const COLUMNAS = [
  columnaDe('fecha', 'Fecha', 'fecha'),
  columnaDe('documento', 'Documento', 'texto'),
  columnaDe('bodega', 'Bodega', 'texto'),
  columnaDe('lote', 'Lote', 'texto'),
  columnaDe('entrada', 'Entrada', 'cantidad'),
  columnaDe('salida', 'Salida', 'cantidad'),
  columnaDe('saldo', 'Saldo', 'cantidad'),
  columnaSensible('costoUnitario', 'Costo unitario', 'costo'),
  columnaSensible('costoTotal', 'Costo del movimiento', 'dinero'),
  columnaSensible('saldoValor', 'Valor del saldo', 'dinero'),
];

const filaDelRenglon = (renglon: RenglonDeKardexDto) =>
  filaDe({
    fecha: renglon.fecha,
    documento:
      renglon.nombreDelDocumento ??
      `${etiquetaDe(ETIQUETA_DE_CLASE_DE_DOCUMENTO, renglon.clase)} n.º ${renglon.numeroDeDocumento}`,
    bodega: renglon.bodegaNombre,
    lote: renglon.loteCodigo,
    entrada: renglon.entrada,
    salida: renglon.salida,
    saldo: renglon.saldoCantidad,
    costoUnitario: renglon.costoUnitario,
    costoTotal: renglon.costoTotal,
    saldoValor: renglon.saldoValor,
  });

function encabezadoDe(kardex: KardexDelArticuloDto, filtros: FiltrosDelReporteDeKardex) {
  return [
    { etiqueta: 'Artículo', valor: `${kardex.articuloCodigo} · ${kardex.articuloNombre}` },
    { etiqueta: 'Unidad base', valor: kardex.unidadBaseNombre },
    { etiqueta: 'Bodega', valor: filtros.bodegaId ? (kardex.renglones[0]?.bodegaNombre ?? 'La elegida') : 'Todas' },
    { etiqueta: 'Período', valor: `${filtros.desde ?? 'el principio'} al ${filtros.hasta ?? 'hoy'}` },
  ];
}

/** Kardex por artículo (§13): los movimientos en orden con su saldo. Es el mismo kardex de la ficha, para imprimir. */
export class ReporteDeKardex implements CasoDeReporte<FiltrosDelReporteDeKardex> {
  constructor(private readonly kardex: KardexDelArticulo) {}

  /**
   * @throws AccesoDenegado si pide el kardex de toda la empresa sin ver todas las bodegas.
   * @throws RecursoNoEncontrado si el artículo o la bodega no existen o no se ven.
   */
  async ejecutar(operador: Operador, filtros: FiltrosDelReporteDeKardex, vista: VistaDelKardex): Promise<ReporteDto> {
    const { articuloId, ...acotados } = filtros;
    const kardex = await this.kardex.ejecutar(operador, { articuloId, filtros: acotados }, vista);
    return reporteSegunLaVista(
      {
        clave: 'kardex',
        titulo: 'Kardex por artículo',
        encabezado: encabezadoDe(kardex, filtros),
        avisos: avisosSegunLaVista(vista),
        columnas: COLUMNAS,
        filas: kardex.renglones.map(filaDelRenglon),
        firmas: [],
      },
      vista,
    );
  }
}
