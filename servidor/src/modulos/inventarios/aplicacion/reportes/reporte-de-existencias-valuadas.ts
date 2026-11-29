import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { mesCompletoQueTerminaEn } from '../../dominio/semestre.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import { nombreDelTipo, siONo, textoDeCantidad, textoDeCosto, textoDeDinero } from './formatos-de-reporte.js';
import type { FiltrosDeExistenciasValuadas, RenglonValuado } from './puertos-de-reportes.js';
import {
  avisosSegunLaVista,
  columnaDe,
  columnaSensible,
  filaDe,
  filaDeTotales,
  reporteSegunLaVista,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'cierres' | 'existenciasValuadas'>;

const COLUMNAS = [
  columnaDe('codigo', 'Código', 'texto'),
  columnaDe('articulo', 'Artículo', 'texto'),
  columnaDe('categoria', 'Categoría', 'texto'),
  columnaDe('bodega', 'Bodega', 'texto'),
  columnaDe('enTransito', 'En tránsito', 'texto'),
  columnaDe('cantidad', 'Cantidad', 'cantidad'),
  columnaSensible('costoUnitario', 'Costo unitario', 'costo'),
  columnaSensible('valor', 'Valor', 'dinero'),
];

const filaDelRenglon = (renglon: RenglonValuado): FilaDeReporte =>
  filaDe(
    {
      codigo: renglon.articuloCodigo,
      articulo: renglon.articuloNombre,
      categoria: renglon.categoriaNombre,
      bodega: renglon.bodegaNombre,
      enTransito: siONo(renglon.enTransito),
      cantidad: textoDeCantidad(renglon.cantidad),
      costoUnitario: textoDeCosto(renglon.costoUnitario),
      valor: textoDeDinero(renglon.valor),
    },
    nombreDelTipo(renglon.tipoDeInventario),
  );

const sumaDe = (renglones: readonly RenglonValuado[]): bigint =>
  renglones.reduce((suma, renglon) => suma + renglon.valor, 0n);

/** Una fila de total: el rótulo va en la columna del artículo y el valor en la del valor. */
const totalDe = (rotulo: string, valor: bigint, grupo: string | null): FilaDeReporte =>
  filaDeTotales({ articulo: rotulo, valor: textoDeDinero(valor) }, grupo);

function agrupar<Clave>(renglones: readonly RenglonValuado[], clave: (r: RenglonValuado) => Clave) {
  const grupos = new Map<Clave, RenglonValuado[]>();
  for (const renglon of renglones) grupos.set(clave(renglon), [...(grupos.get(clave(renglon)) ?? []), renglon]);
  return grupos;
}

/** El detalle por tipo, cada uno con su total, el total general y los totales por categoría. */
function filasDe(renglones: readonly RenglonValuado[]): FilaDeReporte[] {
  const porTipo = [...agrupar(renglones, (r) => nombreDelTipo(r.tipoDeInventario))];
  const detalle = porTipo.flatMap(([tipo, delTipo]) => [
    ...delTipo.map(filaDelRenglon),
    totalDe(`Total ${tipo.toLowerCase()}`, sumaDe(delTipo), tipo),
  ]);
  const porCategoria = [...agrupar(renglones, (r) => r.categoriaNombre)].map(([categoria, delaCategoria]) =>
    totalDe(categoria, sumaDe(delaCategoria), 'Totales por categoría'),
  );
  return [...detalle, totalDe('Total general', sumaDe(renglones), null), ...porCategoria];
}

/**
 * Existencias valuadas (§13): por artículo y bodega, la cantidad, el costo unitario y el valor, con totales por tipo y
 * por categoría. **A un mes cerrado** sale de su foto (`existencias_al_cierre`); **a otra fecha**, de los movimientos, y
 * el reporte lo dice.
 */
export class ReporteDeExistenciasValuadas implements CasoDeReporte<FiltrosDeExistenciasValuadas> {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, filtros: FiltrosDeExistenciasValuadas, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { renglones, origen } = await this.leer(filtros, vista);
      return reporteSegunLaVista(
        {
          clave: 'existencias-valuadas',
          titulo: 'Existencias valuadas',
          encabezado: [
            { etiqueta: 'Corte', valor: filtros.corte },
            { etiqueta: 'Calculado', valor: origen },
          ],
          avisos: avisosSegunLaVista(vista),
          columnas: COLUMNAS,
          filas: filasDe(renglones),
          firmas: [],
        },
        vista,
      );
    });
  }

  private async leer(filtros: FiltrosDeExistenciasValuadas, vista: VistaDelKardex) {
    const { cierres, existenciasValuadas } = this.dependencias;
    const periodo = mesCompletoQueTerminaEn(filtros.corte);
    const cierre = periodo ? await cierres.buscar(periodo) : null;
    if (periodo && cierre?.estado === 'cerrado') {
      return {
        renglones: await existenciasValuadas.alCierre(periodo, filtros),
        origen: `Del cierre de ${periodo.slice(0, 7)}`,
      };
    }
    const renglones = await existenciasValuadas.alCorte(filtros, vista.veTodasLasBodegas);
    return { renglones, origen: 'De los movimientos a esa fecha (el mes no está cerrado)' };
  }
}
