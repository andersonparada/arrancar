import {
  columna,
  comoDinero,
  dinero,
  type CuerpoDeReporte,
  type FilaDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

/** El inventario de lo que se hace por lote, al empezar y al terminar, y lo que salió de él. En centavos. */
export interface InventarioDeLoHecho {
  inicialCentavos: number;
  finalCentavos: number;
}

export interface DatosDelEstadoDeCosto {
  insumosCentavos: number;
  manoDeObraCentavos: number;
  indirectosCentavos: number;
  cambiosDeCostoCentavos: number;
  /** `otrasSalidasCentavos` no incluye lo vendido: eso sigue en el costo de producción y en el de lo vendido. */
  enProceso: InventarioDeLoHecho & { otrasSalidasCentavos: number; vendidoCentavos: number };
  /** `trasladosCentavos`: lo neto que se fue a otras bodegas; solo a quien no las ve todas. */
  terminado: InventarioDeLoHecho & { vendidoCentavos: number; trasladosCentavos?: number };
  /** Los ingredientes de lo que se hace al vender. */
  alVenderCentavos: number;
  /** Falso: la empresa no vende (ni vendió), así que las ventas no se nombran. */
  conVentas: boolean;
  /** Cambios de costo de lo que salió sin venderse y la empresa carga al costo de ventas; cero si no lo hace así. */
  sinVenderAlCostoCentavos: number;
  /** Lo que cambió de costo y todavía no se pone al día. */
  pendienteCentavos: number;
}

type Renglon = [string, number];

const columnas = [columna('concepto', 'Concepto'), dinero('monto', 'Monto')];

const filas = (renglones: readonly Renglon[]): FilaDeReporte[] =>
  renglones.map(([concepto, centavos]) => ({ concepto, monto: comoDinero(centavos) }));

/** Un renglón que solo se muestra cuando tiene algo. */
const siHay = (concepto: string, centavos: number): Renglon[] => (centavos === 0 ? [] : [[concepto, centavos]]);

const costoDelPeriodo = (d: DatosDelEstadoDeCosto) =>
  d.insumosCentavos + d.manoDeObraCentavos + d.indirectosCentavos + d.cambiosDeCostoCentavos;

function produccion(d: DatosDelEstadoDeCosto): { renglones: Renglon[]; total: number } {
  const { enProceso, alVenderCentavos } = d;
  const periodo = costoDelPeriodo(d);
  const terminado = periodo + enProceso.inicialCentavos - enProceso.finalCentavos - enProceso.otrasSalidasCentavos;
  const total = terminado + alVenderCentavos;
  const renglones: Renglon[] = [
    ['Ingredientes e insumos usados en lotes', d.insumosCentavos],
    ['Mano de obra', d.manoDeObraCentavos],
    ['Gastos indirectos (gas, luz y otros)', d.indirectosCentavos],
    ...siHay('Cambios de costo puestos al día', d.cambiosDeCostoCentavos),
    ['Costo de los lotes del período', periodo],
    ['Más: en proceso al empezar', enProceso.inicialCentavos],
    ['Menos: en proceso al terminar', enProceso.finalCentavos],
    ...siHay('Menos: otras salidas de lo que estaba en proceso', enProceso.otrasSalidasCentavos),
    ...(d.conVentas ? [['Más: ingredientes de lo hecho al vender', alVenderCentavos] as Renglon] : []),
    ['Costo total de producción', total],
  ];
  return { renglones, total };
}

/** Lo que del total no está en la bodega ni se vendió: se donó, se perdió o entró por otro lado. */
function seccionDeSalidas(d: DatosDelEstadoDeCosto, total: number): SeccionDeReporte {
  const { terminado, enProceso, alVenderCentavos, sinVenderAlCostoCentavos, conVentas } = d;
  const vendido = terminado.vendidoCentavos + enProceso.vendidoCentavos + alVenderCentavos + sinVenderAlCostoCentavos;
  const traslados = terminado.trasladosCentavos ?? 0;
  const salidas = total + terminado.inicialCentavos - terminado.finalCentavos - traslados;
  const aOtrasBodegas = siHay('Menos: traslados con otras bodegas, netos', traslados);
  const fin: Renglon[] = conVentas
    ? [
        ...aOtrasBodegas,
        ...siHay('Menos: otras salidas, netas (pérdidas, donaciones, compras y ajustes)', salidas - vendido),
        ['Costo de lo vendido', vendido],
        ...siHay('De ello, cambios de costo de lo que salió sin venderse', sinVenderAlCostoCentavos),
      ]
    : [...aOtrasBodegas, ['Salidas de producto terminado, netas (pérdidas, donaciones y ajustes)', salidas]];
  const renglones: Renglon[] = [
    ['Costo total de producción', total],
    ['Más: producto terminado al empezar', terminado.inicialCentavos],
    ['Menos: producto terminado al terminar', terminado.finalCentavos],
    ...fin,
  ];
  const titulo = conVentas ? 'Costo de lo vendido' : 'Producto terminado';
  return { clave: 'terminado', titulo, columnas, filas: filas(renglones), totales: null };
}

/** El estado de costo de producción (`PRODUCCION.md` §14.1, caso I): de los ingredientes a lo vendido. */
export function armarEstadoDeCosto(datos: DatosDelEstadoDeCosto): CuerpoDeReporte {
  const { renglones, total } = produccion(datos);
  const pendiente = datos.pendienteCentavos;
  return {
    columnas,
    filas: filas(renglones),
    totales: null,
    secciones: [seccionDeSalidas(datos, total)],
    notas: [
      'Los inventarios son solo de lo que se hace aquí por lote; lo comprado y sin usar no entra.',
      ...(pendiente === 0
        ? []
        : [`Hay cambios de costo por poner al día (Q ${comoDinero(pendiente)}): todavía no están en estas cifras.`]),
    ],
  };
}
