import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import {
  ETIQUETA_DE_CAUSA_DE_AJUSTE,
  ETIQUETA_DE_ESTADO_DE_AJUSTE,
  ETIQUETA_DE_ORIGEN_DE_AJUSTE,
  etiquetaDe,
} from '../../dominio/etiquetas-de-reportes.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import { siONo, textoDeCantidad } from './formatos-de-reporte.js';
import type { FiltrosDePeriodo, LineaDeAjusteDelReporte } from './puertos-de-reportes.js';
import {
  avisosSegunLaVista,
  columnaDe,
  filaDe,
  filaDeTotales,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'ajustes'>;

const COLUMNAS = [
  columnaDe('ajuste', 'Ajuste', 'entero'),
  columnaDe('fecha', 'Fecha', 'fecha'),
  columnaDe('estado', 'Estado', 'texto'),
  columnaDe('bodega', 'Bodega', 'texto'),
  columnaDe('codigo', 'Código', 'texto'),
  columnaDe('articulo', 'Artículo', 'texto'),
  columnaDe('cantidad', 'Cantidad', 'cantidad'),
  columnaDe('soporte', 'Con soporte', 'texto'),
  columnaDe('requiereFactura', 'Requiere factura', 'texto'),
  columnaDe('fel', 'Factura (FEL)', 'texto'),
  columnaDe('origen', 'Origen', 'texto'),
  columnaDe('autorizo', 'Autorizó', 'texto'),
];

const quienAutorizo = ({ aprobadoPorNombre, autoaprobada }: LineaDeAjusteDelReporte): string =>
  autoaprobada ? `${aprobadoPorNombre ?? ''} (autoaprobada)`.trim() : (aprobadoPorNombre ?? '');

/** Si el ajuste pide factura (IVA de un faltante sin causa exceptuada o con soporte): si ya se anotó o falta. */
const estadoDeLaFactura = (linea: LineaDeAjusteDelReporte): string => {
  if (!linea.requiereFactura) return 'No aplica';
  if (linea.felAnotada) return 'Anotada';
  return linea.estado === 'anulado' ? 'No aplica (anulado)' : 'Pendiente';
};

const filaDeLaLinea = (linea: LineaDeAjusteDelReporte): FilaDeReporte =>
  filaDe(
    {
      ajuste: linea.numeroDeAjuste,
      fecha: linea.fecha,
      estado: etiquetaDe(ETIQUETA_DE_ESTADO_DE_AJUSTE, linea.estado),
      bodega: linea.bodegaNombre,
      codigo: linea.articuloCodigo,
      articulo: linea.articuloNombre,
      cantidad: textoDeCantidad(linea.cantidad),
      soporte: siONo(linea.tieneSoporte),
      requiereFactura: siONo(linea.requiereFactura && linea.estado !== 'anulado'),
      fel: estadoDeLaFactura(linea),
      origen: etiquetaDe(ETIQUETA_DE_ORIGEN_DE_AJUSTE, linea.origen),
      autorizo: quienAutorizo(linea),
    },
    etiquetaDe(ETIQUETA_DE_CAUSA_DE_AJUSTE, linea.causa),
  );

/** Las líneas por causa, cada causa con su cuenta (las unidades de los artículos no se suman). */
function filasDe(lineas: readonly LineaDeAjusteDelReporte[]): FilaDeReporte[] {
  const porCausa = new Map<string, LineaDeAjusteDelReporte[]>();
  for (const linea of lineas) porCausa.set(linea.causa, [...(porCausa.get(linea.causa) ?? []), linea]);
  return [...porCausa].flatMap(([causa, deLaCausa]) => {
    const grupo = etiquetaDe(ETIQUETA_DE_CAUSA_DE_AJUSTE, causa);
    return [
      ...deLaCausa.map(filaDeLaLinea),
      filaDeTotales({ articulo: `${grupo}: ${deLaCausa.length} líneas` }, grupo),
    ];
  });
}

/**
 * Ajustes y faltantes (§13): las líneas de los ajustes del período por causa, con soporte sí o no y si piden factura
 * (FEL anotada o pendiente). Los `error_de_registro` salen en su propio grupo (R-14): se revisan aparte.
 */
export class ReporteDeAjustesYFaltantes implements CasoDeReporte<FiltrosDePeriodo> {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, filtros: FiltrosDePeriodo, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo, ajustes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      clave: 'ajustes-y-faltantes',
      titulo: 'Ajustes y faltantes',
      encabezado: [{ etiqueta: 'Período', valor: `${filtros.desde} al ${filtros.hasta}` }],
      avisos: avisosSegunLaVista(vista),
      columnas: COLUMNAS,
      filas: filasDe(await ajustes.lineasDeAjustes(filtros)),
      firmas: [],
    }));
  }
}
