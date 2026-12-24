import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { sumarDias } from '../../../core/calendario/dominio/fecha-iso.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import { diasEntre, textoDeCantidad, contado, DIAS } from './formatos-de-reporte.js';
import type { LoteAlVencer } from './puertos-de-reportes.js';
import { avisosSegunLaVista, columnaDe, filaDe, type FilaDeReporte, type ReporteDto } from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'reloj' | 'vencimientos' | 'diasDeAviso'>;

export interface FiltrosDelReporteDeVencimientos {
  /** Por omisión, los días de aviso de la empresa. */
  dias?: number;
  bodegaId?: string;
}

const COLUMNAS = [
  columnaDe('codigo', 'Código', 'texto'),
  columnaDe('articulo', 'Artículo', 'texto'),
  columnaDe('lote', 'Lote', 'texto'),
  columnaDe('vencimiento', 'Vence', 'fecha'),
  columnaDe('diasParaVencer', 'Días para vencer', 'entero'),
  columnaDe('bodega', 'Bodega', 'texto'),
  columnaDe('cantidad', 'Cantidad', 'cantidad'),
];

const VENCIDOS = 'Vencidos';
const POR_VENCER = 'Por vencer';

/** Los días que faltan para que venza (negativos si ya venció). */
const diasParaVencer = (hoy: string, vencimiento: string): number => diasEntre(hoy, vencimiento) - 1;

const filaDelLote = (lote: LoteAlVencer, hoy: string): FilaDeReporte =>
  filaDe(
    {
      codigo: lote.articuloCodigo,
      articulo: lote.articuloNombre,
      lote: lote.loteCodigo,
      vencimiento: lote.vencimiento,
      diasParaVencer: diasParaVencer(hoy, lote.vencimiento),
      bodega: lote.bodegaNombre,
      cantidad: textoDeCantidad(lote.cantidad),
    },
    lote.vencimiento < hoy ? VENCIDOS : POR_VENCER,
  );

/** Artículos por vencer (§13): los lotes con existencia que vencen dentro de N días o ya vencieron, por bodega. */
export class ReporteDeArticulosPorVencer implements CasoDeReporte<FiltrosDelReporteDeVencimientos> {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, filtros: FiltrosDelReporteDeVencimientos, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo, reloj, vencimientos, diasDeAviso } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const dias = filtros.dias ?? (await diasDeAviso.paraEmpresa(operador));
      const limite = sumarDias(hoy, dias);
      const lotes = await vencimientos.lotesQueVencenHasta(limite, filtros.bodegaId);
      return {
        clave: 'articulos-por-vencer',
        titulo: 'Artículos por vencer',
        encabezado: [
          { etiqueta: 'Hoy', valor: hoy },
          { etiqueta: 'Vencen hasta', valor: `${limite} (${contado(dias, DIAS)})` },
        ],
        avisos: avisosSegunLaVista(vista),
        columnas: COLUMNAS,
        filas: lotes.map((lote) => filaDelLote(lote, hoy)),
        firmas: [],
      };
    });
  }
}
