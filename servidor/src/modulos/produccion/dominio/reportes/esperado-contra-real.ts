import {
  aDiezmilesimas,
  cantidad,
  columna,
  comoCantidad,
  comoDinero,
  dinero,
  totalesDeDinero,
  type ColumnaDeReporte,
  type CuerpoDeReporte,
  type FilaDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

export interface LoteHecho {
  numero: number;
  fecha: string;
  producto: string;
  unidad: string;
  preparada: string;
  /** Con varios productos no hay una cantidad que salió: `buenos` viene nulo y lo esperado no se prorratea. */
  rinde: 'un_producto' | 'varios';
  buenos: string | null;
  danados: string;
  esperadoCentavos: number;
  realCentavos: number;
  perdidoCentavos: number;
}

export interface IngredienteGastado {
  nombre: string;
  unidad: string;
  esperado: string;
  usado: string;
  perdido: string;
  costoCentavos: number;
}

/**
 * Lo que debió costar lo que salió (bueno y dañado): el costo esperado de la tanda, en proporción a lo preparado. Con
 * el caso A1: 1,300.00 por 100 y salieron 98, es 1,274.00; si costó 1,340.00, la diferencia es 66.00.
 */
export function esperadoDeLoQueSalio(
  lote: Pick<LoteHecho, 'danados' | 'preparada' | 'esperadoCentavos'> & { buenos: string },
): number {
  const salio = aDiezmilesimas(lote.buenos) + aDiezmilesimas(lote.danados);
  return Math.round((lote.esperadoCentavos * salio) / aDiezmilesimas(lote.preparada));
}

const columnasDeCantidad = [
  columna('producto', 'Producto'),
  columna('lote', 'Lote', 'entero'),
  columna('fecha', 'Fecha', 'fecha'),
  cantidad('preparada', 'Preparó para'),
  cantidad('buenos', 'Salieron en buen estado'),
  cantidad('danados', 'Con daño'),
  columna('unidad', 'Unidad'),
];

const columnasDeDinero = [
  dinero('esperado', 'Debió costar'),
  dinero('real', 'Costó'),
  dinero('diferencia', 'Diferencia'),
  dinero('perdido', 'Perdido aparte'),
];

const esperadoDelLote = (lote: LoteHecho): number =>
  lote.rinde === 'varios' ? lote.esperadoCentavos : esperadoDeLoQueSalio({ ...lote, buenos: lote.buenos ?? '0' });

function filaDeLote(lote: LoteHecho, verCostos: boolean): FilaDeReporte {
  const deUno = (texto: string | null) => (lote.rinde === 'varios' ? null : comoCantidad(aDiezmilesimas(texto ?? '0')));
  const fila: FilaDeReporte = {
    ...{ lote: lote.numero, fecha: lote.fecha, producto: lote.producto, unidad: lote.unidad },
    preparada: comoCantidad(aDiezmilesimas(lote.preparada)),
    buenos: deUno(lote.buenos),
    danados: deUno(lote.danados),
  };
  if (!verCostos) return fila;
  const esperado = esperadoDelLote(lote);
  return {
    ...fila,
    esperado: comoDinero(esperado),
    real: comoDinero(lote.realCentavos),
    diferencia: comoDinero(lote.realCentavos - esperado),
    perdido: comoDinero(lote.perdidoCentavos),
  };
}

function filaDeIngrediente(uno: IngredienteGastado, verCostos: boolean): FilaDeReporte {
  const [esperado, usado, perdido] = [uno.esperado, uno.usado, uno.perdido].map(aDiezmilesimas) as [
    number,
    number,
    number,
  ];
  return {
    ...{ ingrediente: uno.nombre, unidad: uno.unidad },
    esperado: comoCantidad(esperado),
    usado: comoCantidad(usado),
    perdido: comoCantidad(perdido),
    deMas: comoCantidad(usado + perdido - esperado),
    ...(verCostos && { costo: comoDinero(uno.costoCentavos) }),
  };
}

function seccionDeIngredientes(ingredientes: readonly IngredienteGastado[], verCostos: boolean): SeccionDeReporte {
  const columnas: ColumnaDeReporte[] = [
    columna('ingrediente', 'Ingrediente'),
    cantidad('esperado', 'Debió salir'),
    cantidad('usado', 'Se usó'),
    cantidad('perdido', 'Se perdió'),
    cantidad('deMas', 'De más (o de menos)'),
    columna('unidad', 'Unidad'),
    ...(verCostos ? [dinero('costo', 'Costo de lo usado')] : []),
  ];
  const filas = ingredientes.map((uno) => filaDeIngrediente(uno, verCostos));
  const totales = totalesDeDinero(columnas, filas);
  return { clave: 'ingredientes', titulo: 'Por ingrediente', columnas, filas, totales: verCostos ? totales : null };
}

export function armarEsperadoContraReal(
  { lotes, ingredientes }: { lotes: readonly LoteHecho[]; ingredientes: readonly IngredienteGastado[] },
  { verCostos, conVentas }: { verCostos: boolean; conVentas: boolean },
): CuerpoDeReporte {
  const columnas = [...columnasDeCantidad, ...(verCostos ? columnasDeDinero : [])];
  const filas = lotes.map((lote) => filaDeLote(lote, verCostos));
  return {
    columnas,
    filas,
    totales: verCostos ? totalesDeDinero(columnas, filas) : null,
    secciones: filas.length > 0 ? [seccionDeIngredientes(ingredientes, verCostos)] : [],
    notas: [
      ...(conVentas ? ['Solo los lotes: lo que se hace al vender sale justo como dice la receta.'] : []),
      ...(verCostos ? ['«Costó» es el costo del día del lote; lo que cambió después sale en «Costo y margen».'] : []),
    ],
  };
}
