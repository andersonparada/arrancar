import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { BLOQUES_DEL_REPORTE_SEMESTRAL, bloqueDelReporteSemestral } from '../../dominio/clase-sat.js';
import { ReporteSinAlcanceTotal, SemestreSinCerrar } from '../../dominio/errores-de-reportes.js';
import { corteDelSemestre, type CorteDeSemestre } from '../../dominio/semestre.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import { avisosDeAutorizacion, lineaDeAutorizacion } from './autorizacion-en-el-reporte.js';
import { articulosDelCierre, costoUnitarioDelArticulo, type ArticuloDelCierre } from './articulos-del-cierre.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import { textoDeCantidad, textoDeCosto, textoDeDinero } from './formatos-de-reporte.js';
import type { LineaEnTransito } from './puertos-de-reportes.js';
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

export interface FiltrosDelReporteSemestral {
  anio: number;
  semestre: number;
}

export const BLOQUE_EN_TRANSITO = 'Mercadería en tránsito (compras sin recibir)';

const COLUMNAS = [
  columnaDe('codigo', 'Código o documento', 'texto'),
  columnaDe('articulo', 'Artículo o descripción', 'texto'),
  columnaDe('cantidad', 'Cantidad', 'cantidad'),
  columnaSensible('costoUnitario', 'Costo unitario', 'costo'),
  columnaSensible('valor', 'Valor', 'dinero'),
];

const AVISO_DE_PLANTILLA =
  'Las columnas definitivas se cierran al ver la plantilla oficial de la SAT (INV-P8). Suministros y repuestos de consumo ' +
  'interno salen en «Sin clase de la SAT» hasta decidir su clase (INV-P14). La mercadería en tránsito (compras del libro ' +
  'sin recibir al corte) se muestra aparte y no suma al total; si se incluye, y cuándo la propiedad ya pasó, se decide con la plantilla.';

const filaDelArticulo = (articulo: ArticuloDelCierre, bloque: string): FilaDeReporte =>
  filaDe(
    {
      codigo: articulo.codigo,
      articulo: articulo.nombre,
      cantidad: textoDeCantidad(articulo.cantidad),
      costoUnitario: textoDeCosto(costoUnitarioDelArticulo(articulo)),
      valor: textoDeDinero(articulo.valor),
    },
    bloque,
  );

function filasPorBloque(articulos: readonly ArticuloDelCierre[]): FilaDeReporte[] {
  const bloques = new Map<string, ArticuloDelCierre[]>();
  for (const articulo of articulos) {
    const bloque = bloqueDelReporteSemestral(articulo.tipoDeInventario);
    bloques.set(bloque, [...(bloques.get(bloque) ?? []), articulo]);
  }
  const enOrden = [...bloques].sort(
    ([a], [b]) => BLOQUES_DEL_REPORTE_SEMESTRAL.indexOf(a) - BLOQUES_DEL_REPORTE_SEMESTRAL.indexOf(b),
  );
  return enOrden.flatMap(([bloque, delBloque]) => [
    ...delBloque.map((articulo) => filaDelArticulo(articulo, bloque)),
    filaDeTotales({ articulo: `Total ${bloque}`, valor: textoDeDinero(suma(delBloque)) }, bloque),
  ]);
}

const suma = (articulos: readonly { valor: bigint }[]): bigint => articulos.reduce((total, a) => total + a.valor, 0n);

function filasEnTransito(lineas: readonly LineaEnTransito[]): FilaDeReporte[] {
  if (lineas.length === 0) return [];
  return [
    ...lineas.map((linea) =>
      filaDe(
        {
          codigo: linea.documento,
          articulo: `${linea.proveedor} · ${linea.descripcion}`,
          valor: textoDeDinero(linea.costo),
        },
        BLOQUE_EN_TRANSITO,
      ),
    ),
    filaDeTotales(
      {
        articulo: `Total ${BLOQUE_EN_TRANSITO.toLowerCase()}`,
        valor: textoDeDinero(suma(lineas.map((l) => ({ valor: l.costo })))),
      },
      BLOQUE_EN_TRANSITO,
    ),
  ];
}

/**
 * Reporte semestral de inventarios de la SAT (§13, V-4): sale de la foto del cierre de junio o de diciembre, con cada
 * artículo en la clase de la SAT de su tipo, la mercadería en tránsito y la autorización del libro. Exige alcance total.
 */
export class ReporteSemestral implements CasoDeReporte<FiltrosDelReporteSemestral> {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws ReporteSinAlcanceTotal si no ve todas las bodegas.
   * @throws SemestreSinCerrar si el mes de corte no está cerrado.
   */
  async ejecutar(operador: Operador, filtros: FiltrosDelReporteSemestral, vista: VistaDelKardex): Promise<ReporteDto> {
    if (!vista.veTodasLasBodegas) throw new ReporteSinAlcanceTotal('Reporte semestral de la SAT');
    const corte = corteDelSemestre(filtros.anio, filtros.semestre);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
      reporteSegunLaVista(await this.armar(corte), vista),
    );
  }

  private async armar(corte: CorteDeSemestre): Promise<ReporteDto> {
    const { cierres, libro } = this.dependencias;
    const cierre = await cierres.buscar(corte.periodo);
    if (cierre?.estado !== 'cerrado') throw new SemestreSinCerrar(corte.periodo);
    const articulos = articulosDelCierre(await cierres.existencias(corte.periodo));
    const autorizacion = await libro.autorizacionVigenteAl(corte.fin);
    return {
      clave: 'semestral',
      titulo: 'Reporte semestral de inventarios (SAT)',
      encabezado: [
        { etiqueta: 'Semestre', valor: `${corte.inicio} al ${corte.fin}` },
        { etiqueta: 'Método de costeo', valor: cierre.metodo === 'peps' ? 'PEPS' : 'Promedio ponderado' },
        lineaDeAutorizacion(autorizacion),
      ],
      avisos: [AVISO_DE_PLANTILLA, ...avisosDelRegimen(cierre.regimenIsr), ...avisosDeAutorizacion(autorizacion)],
      columnas: COLUMNAS,
      filas: [...filasPorBloque(articulos), ...filasEnTransito(await libro.comprasEnTransito(corte.fin))],
      firmas: [],
    };
  }
}

function avisosDelRegimen(regimenIsr: string | null): string[] {
  if (regimenIsr === 'utilidades') return [];
  return [
    regimenIsr === null
      ? 'La empresa no tenía datos fiscales al cierre: no se sabe si está en el régimen sobre las utilidades.'
      : 'La empresa no estaba en el régimen sobre las utilidades al cierre: este reporte semestral no la obliga.',
  ];
}
