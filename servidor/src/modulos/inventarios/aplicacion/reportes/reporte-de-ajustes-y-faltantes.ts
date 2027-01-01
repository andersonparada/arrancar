import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import {
  ETIQUETA_DE_CAUSA_DE_AJUSTE,
  ETIQUETA_DE_ESTADO_DE_AJUSTE,
  ETIQUETA_DE_ORIGEN_DE_AJUSTE,
  etiquetaDe,
} from '../../dominio/etiquetas-de-reportes.js';
import { deCentavosEnteros } from '../../dominio/decimales.js';
import type { EstadoDeFactura } from '../../dominio/factura-del-faltante.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import { COLUMNA_DEL_EFECTO_EN_COSTO, filasDeCorrecciones } from './grupo-de-correcciones-de-peso.js';
import { siONo, textoDeCantidad } from './formatos-de-reporte.js';
import type { FiltrosDePeriodo, LineaDeAjusteDelReporte } from './puertos-de-reportes.js';
import {
  avisosSegunLaVista,
  columnaDe,
  columnaSensible,
  reporteSegunLaVista,
  filaDe,
  filaDeTotales,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'ajustes' | 'correccionesDePeso'>;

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
  columnaDe('facturaNumero', 'Factura n.º', 'texto'),
  columnaDe('origen', 'Origen', 'texto'),
  columnaDe('autorizo', 'Autorizó', 'texto'),
];

/** Solo aparece cuando hay algo que confirmar: sin merma normal, el reporte es el de siempre. */
const COLUMNA_DE_IVA = columnaSensible('ivaPorConfirmar', 'IVA por confirmar', 'dinero');

const hayIvaPorConfirmar = (lineas: readonly LineaDeAjusteDelReporte[]): boolean =>
  lineas.some((linea) => (linea.ivaPorConfirmar ?? null) !== null);

const ivaDe = (centavos: bigint | null | undefined): Record<string, string> =>
  centavos === null || centavos === undefined ? {} : { ivaPorConfirmar: deCentavosEnteros(centavos) };

const totalDeIva = (lineas: readonly LineaDeAjusteDelReporte[]) =>
  ivaDe(hayIvaPorConfirmar(lineas) ? lineas.reduce((total, l) => total + (l.ivaPorConfirmar ?? 0n), 0n) : null);

const quienAutorizo = ({ aprobadoPorNombre, autoaprobada, aprobadoPorElDueno }: LineaDeAjusteDelReporte): string => {
  const marca = aprobadoPorElDueno ? '(dueño, sin otra persona)' : autoaprobada ? '(autoaprobada)' : '';
  return `${aprobadoPorNombre ?? ''} ${marca}`.trim();
};

const ETIQUETA_DE_FACTURA: Record<EstadoDeFactura, string> = {
  anotada: 'Anotada',
  pendiente: 'Pendiente',
  no_se_factura: 'No se factura',
  no_aplica: 'No aplica',
};

/** De un ajuste anulado, el faltante que pedía factura dice por qué ya no aplica (VCJ-4j). */
const facturaDe = ({ factura, requiereFactura, estado }: LineaDeAjusteDelReporte): string =>
  factura === 'no_aplica' && requiereFactura && estado === 'anulado'
    ? 'No aplica (anulado)'
    : ETIQUETA_DE_FACTURA[factura];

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
      fel: facturaDe(linea),
      facturaNumero: linea.facturaNumero,
      origen: etiquetaDe(ETIQUETA_DE_ORIGEN_DE_AJUSTE, linea.origen),
      autorizo: quienAutorizo(linea),
      ...ivaDe(linea.ivaPorConfirmar),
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
      filaDeTotales({ articulo: `${grupo}: ${deLaCausa.length} líneas`, ...totalDeIva(deLaCausa) }, grupo),
    ];
  });
}

const columnasDe = (lineas: readonly LineaDeAjusteDelReporte[], conCorrecciones: boolean) => [
  ...COLUMNAS,
  ...(hayIvaPorConfirmar(lineas) ? [COLUMNA_DE_IVA] : []),
  ...(conCorrecciones ? [COLUMNA_DEL_EFECTO_EN_COSTO] : []),
];

/**
 * Ajustes y faltantes (§13): las líneas de los ajustes del período por causa, con soporte sí o no y si piden factura
 * (anotada, pendiente o que no se factura, línea por línea). Los `error_de_registro` salen en su propio grupo (R-14): se revisan aparte.
 */
export class ReporteDeAjustesYFaltantes implements CasoDeReporte<FiltrosDePeriodo> {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, filtros: FiltrosDePeriodo, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo, ajustes, correccionesDePeso } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lineas = await ajustes.lineasDeAjustes(filtros);
      const correcciones = await correccionesDePeso.delPeriodo(operador, {
        ...filtros,
        paraExportar: vista.paraExportar,
      });
      const reporte: ReporteDto = {
        clave: 'ajustes-y-faltantes',
        titulo: 'Ajustes y faltantes',
        encabezado: [{ etiqueta: 'Período', valor: `${filtros.desde} al ${filtros.hasta}` }],
        avisos: avisosSegunLaVista(vista),
        columnas: columnasDe(lineas, correcciones.length > 0),
        filas: [...filasDe(lineas), ...filasDeCorrecciones(correcciones)],
        firmas: [],
      };
      return reporteSegunLaVista(reporte, vista);
    });
  }
}
