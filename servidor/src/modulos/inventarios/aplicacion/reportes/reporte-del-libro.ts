import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { AnioSinCerrar, ReporteSinAlcanceTotal } from '../../dominio/errores-de-reportes.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import {
  articulosDeSaldosIniciales,
  articulosDelCierre,
  costoUnitarioDelArticulo,
  type ArticuloDelCierre,
} from './articulos-del-cierre.js';
import { avisosDeAutorizacion, lineaDeAutorizacion } from './autorizacion-en-el-reporte.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import { nombreDelTipo, textoDeCantidad, textoDeCosto, textoDeDinero } from './formatos-de-reporte.js';
import {
  columnaDe,
  columnaSensible,
  filaDe,
  filaDeTotales,
  reporteSegunLaVista,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'cierres' | 'libro'>;

export interface FiltrosDelReporteDelLibro {
  anio: number;
}

const COLUMNAS = [
  columnaDe('tipo', 'Tipo de inventario', 'texto'),
  columnaDe('codigo', 'Código', 'texto'),
  columnaDe('articulo', 'Artículo', 'texto'),
  columnaDe('cantidad', 'Cantidad', 'cantidad'),
  columnaSensible('costoUnitario', 'Costo unitario', 'costo'),
  columnaSensible('valor', 'Valor', 'dinero'),
];

const filaDelArticulo = (articulo: ArticuloDelCierre, grupo: string): FilaDeReporte =>
  filaDe(
    {
      tipo: nombreDelTipo(articulo.tipoDeInventario),
      codigo: articulo.codigo,
      articulo: articulo.nombre,
      cantidad: textoDeCantidad(articulo.cantidad),
      costoUnitario: textoDeCosto(costoUnitarioDelArticulo(articulo)),
      valor: textoDeDinero(articulo.valor),
    },
    grupo,
  );

/** Una apertura sin renglones puede ser una carga inicial pendiente o un año anterior sin cerrar: se avisa. */
const avisosDeApertura = (articulos: readonly ArticuloDelCierre[]): string[] =>
  articulos.length > 0
    ? []
    : [
        'La apertura del año no tiene renglones: revise los saldos iniciales o el cierre de diciembre del año anterior.',
      ];

const suma = (articulos: readonly ArticuloDelCierre[]): bigint => articulos.reduce((total, a) => total + a.valor, 0n);

/** El detalle de una sección, con el total de cada tipo y el total de la sección. */
function seccion(grupo: string, articulos: readonly ArticuloDelCierre[]): FilaDeReporte[] {
  const porTipo = new Map<string, ArticuloDelCierre[]>();
  for (const articulo of articulos) {
    const tipo = nombreDelTipo(articulo.tipoDeInventario);
    porTipo.set(tipo, [...(porTipo.get(tipo) ?? []), articulo]);
  }
  const totales = [...porTipo].map(([tipo, delTipo]) =>
    filaDeTotales({ tipo, articulo: `Total ${tipo.toLowerCase()}`, valor: textoDeDinero(suma(delTipo)) }, grupo),
  );
  return [
    ...articulos.map((articulo) => filaDelArticulo(articulo, grupo)),
    ...totales,
    filaDeTotales({ articulo: `Total ${grupo.toLowerCase()}`, valor: textoDeDinero(suma(articulos)) }, grupo),
  ];
}

/**
 * Detalle para el Libro de inventarios (§13): la apertura del año y el cierre de diciembre, por artículo con totales por
 * tipo, con la autorización del libro y espacio para las firmas del comerciante y el contador. Exige alcance total.
 */
export class ReporteDelLibroDeInventarios implements CasoDeReporte<FiltrosDelReporteDelLibro> {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws ReporteSinAlcanceTotal si no ve todas las bodegas.
   * @throws AnioSinCerrar si diciembre del año no está cerrado.
   */
  async ejecutar(operador: Operador, filtros: FiltrosDelReporteDelLibro, vista: VistaDelKardex): Promise<ReporteDto> {
    if (!vista.veTodasLasBodegas) throw new ReporteSinAlcanceTotal('Detalle para el Libro de inventarios');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
      reporteSegunLaVista(await this.armar(filtros.anio), vista),
    );
  }

  private async armar(anio: number): Promise<ReporteDto> {
    const cierre = await this.cierreDeDiciembre(anio);
    const apertura = await this.apertura(anio);
    const autorizacion = await this.dependencias.libro.autorizacionVigenteAl(`${anio}-12-31`);
    return {
      clave: 'libro-de-inventarios',
      titulo: `Detalle para el Libro de inventarios ${anio}`,
      encabezado: [lineaDeAutorizacion(autorizacion)],
      avisos: [...avisosDeAutorizacion(autorizacion), ...avisosDeApertura(apertura.articulos)],
      columnas: COLUMNAS,
      filas: [...seccion(apertura.titulo, apertura.articulos), ...seccion('Cierre al 31 de diciembre', cierre)],
      firmas: ['Comerciante o representante legal', 'Contador'],
    };
  }

  private async cierreDeDiciembre(anio: number): Promise<ArticuloDelCierre[]> {
    const { cierres } = this.dependencias;
    const cierre = await cierres.buscar(`${anio}-12-01`);
    if (cierre?.estado !== 'cerrado') throw new AnioSinCerrar(anio);
    return articulosDelCierre(await cierres.existencias(`${anio}-12-01`));
  }

  /** La apertura: los saldos iniciales con fecha del año o, si no hay, el cierre de diciembre del año anterior. */
  private async apertura(anio: number): Promise<{ titulo: string; articulos: ArticuloDelCierre[] }> {
    const { cierres, libro } = this.dependencias;
    const saldos = await libro.saldosInicialesDelAnio(anio);
    if (saldos.length > 0)
      return { titulo: 'Apertura (saldos iniciales)', articulos: articulosDeSaldosIniciales(saldos) };
    const anterior = `${anio - 1}-12-01`;
    const cierre = await cierres.buscar(anterior);
    const articulos = cierre?.estado === 'cerrado' ? articulosDelCierre(await cierres.existencias(anterior)) : [];
    return { titulo: 'Apertura (cierre del año anterior)', articulos };
  }
}
