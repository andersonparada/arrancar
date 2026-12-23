import type { FilaDeReporte, VistaDeReporte } from '../dto/reporte.dto.js';
import type { UnidadDeReporte } from '../../dominio/unidad-de-reporte.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';
import { seccionDeLineasSinAsignar } from './secciones-comunes.js';
import { leyendaDeBodegas, sinAjustesParciales, sinRazonesParciales } from './cifras-por-bodega.js';
import { subtotalesPorCiclo } from './subtotales-por-ciclo.js';
import { columnasConUnidad } from './superficie-de-reporte.js';

const COLUMNAS_POR_PARCELA = [
  columna('ciclo', 'Ciclo'),
  columna('parcela', 'Parcela'),
  columna('superficie', 'Superficie sembrada', 'cantidad'),
  columna('ingresos', 'Ingresos realizados', 'dinero'),
  columna('costoVendido', 'Costo de lo vendido', 'dinero'),
  columna('ajusteVendido', 'Ajuste del cierre sobre lo vendido', 'dinero'),
  columna('deterioroVendido', 'Deterioro de lo vendido', 'dinero'),
  columna('margen', 'Margen realizado', 'dinero'),
  columna('marca', 'Cifras repartidas'),
  columna('costoDirecto', 'Costo directo acumulado (gestión)', 'dinero'),
  columna('costoRepartido', 'Costo repartido por superficie (gestión)', 'dinero'),
  columna('costoAcumulado', 'Costo acumulado del ciclo (gestión)', 'dinero'),
  columna('perdidaRegistrada', 'Pérdida registrada (gestión)', 'dinero'),
  columna('costoNeto', 'Costo neto: acumulado menos pérdida (gestión)', 'dinero'),
  columna('cosechado', 'Cosechado (principal, gestión)', 'cantidad'),
  columna('costoPorUnidad', 'Costo por unidad cosechada (gestión)', 'dinero'),
];

/** El dinero que se suma por parcela: ni la superficie, ni lo cosechado (mezcla unidades), ni el costo por unidad. */
const TOTALES_POR_PARCELA = [
  'ingresos',
  'costoVendido',
  'ajusteVendido',
  'deterioroVendido',
  'margen',
  'costoDirecto',
  'costoRepartido',
  'costoAcumulado',
  'perdidaRegistrada',
  'costoNeto',
];

/** Qué es el deterioro y por qué puede no coincidir con la partida: va en las dos secciones. */
const NOTAS_DEL_DETERIORO = [
  'Deterioro es el costo que el precio de venta no alcanza a cubrir. No es producto dañado ni merma.',
  'Las devoluciones y las ventas de otro lote pueden hacer que estos montos no coincidan con la partida del cierre.',
];

const NOTAS_POR_PARCELA = [
  'Es información de gestión, no contable. El margen realizado de cada parcela es su ingreso del período menos el costo de lo vendido del período, menos el ajuste del cierre sobre lo vendido y menos el deterioro de lo vendido, repartidos con los mismos pesos: la parcela de la cosecha del lote y, si no se sabe, la superficie sembrada (marca «repartido por superficie»). La suma por parcela es el margen del ciclo de este reporte.',
  'Información de gestión: compara el costo de cada parcela con lo que cosechó; no es margen del período. El costo acumulado llega hasta «hasta»: lo directo es lo que el origen (labores, jornales, aplicaciones) ligó a la parcela y el resto del ciclo se reparte por superficie. Una parcela con costo y sin cosecha (granizo, plantación perdida) sale marcada «Sin cosecha», sin margen del período: la que perdió toda su superficie sale marcada «Pérdida total». El costo neto de cada parcela, es decir su costo menos lo registrado como pérdida (repartida por la superficie de cada parcela en la pérdida), va dentro del costo de los lotes del ciclo. Lo perdido se reconoció como gasto al registrar la pérdida. El costo por unidad cosechada se calcula sobre el costo neto. Lo cosechado sin parcela sale en «Sin parcela».',
  '«Cosecha sin parcela»: el ciclo tiene cosecha anotada sin decir de qué parcela salió.',
  ...NOTAS_DEL_DETERIORO,
];

/** La rentabilidad por parcela: el margen reparte el costo de lo vendido con los pesos del ingreso (opción C del contador). */
function seccionPorParcela(porParcela: FilaDeReporte[], unidad: UnidadDeReporte, vista: VistaDeReporte): SeccionLeida {
  const { filas, vaciadas } = sinAjustesParciales(porParcela, ['ajusteVendido', 'deterioroVendido', 'margen'], vista);
  const ciclosVaciados = new Set(porParcela.filter((fila) => fila.conAjuste === 'si').map((fila) => fila.ciclo));
  return {
    clave: 'por-parcela',
    titulo: 'Rentabilidad por parcela',
    columnas: columnasConUnidad(COLUMNAS_POR_PARCELA, unidad),
    filas: sinRazonesParciales(filas, ['costoPorUnidad'], vista),
    sumar: TOTALES_POR_PARCELA,
    sinTotal: vaciadas,
    subtotales: subtotalesPorCiclo({ filas, sumar: TOTALES_POR_PARCELA, vaciadas, ciclosVaciados }),
    notas: NOTAS_POR_PARCELA,
  };
}

/** Sin el alcance total de bodegas, la existencia estimada no puede contar lo que va de una a otra. */
const sinTransito = (vista: VistaDeReporte): string[] =>
  vista.veTodasLasBodegas ? [] : ['No incluye lo que viaja entre bodegas.'];

/** Las cifras que dependen de cómo se repartió el cierre entre las salidas. */
const CON_EL_AJUSTE = ['ajusteVendido', 'deterioroVendido', 'margen', 'ajusteOtras', 'deterioroOtros'];

/** Rentabilidad por ciclo: lo vendido de los lotes del ciclo contra su costo, con lo que sigue en bodega aparte. */
export const rentabilidad: DefinicionDeReporte = {
  clave: 'rentabilidad',
  titulo: 'Rentabilidad por ciclo',
  conMontos: true,
  alcances: ['bodegas', 'cajas'],
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cultivo', 'Cultivo'),
    columna('localidad', 'Localidad'),
    columna('ingresos', 'Ingresos realizados', 'dinero'),
    columna('costoVendido', 'Costo de lo vendido', 'dinero'),
    columna('ajusteVendido', 'Ajuste del cierre sobre lo vendido', 'dinero'),
    columna('deterioroVendido', 'Deterioro de lo vendido', 'dinero'),
    columna('margen', 'Margen realizado', 'dinero'),
    columna('existenciaEstimada', 'Existencia al precio de referencia, sin IVA (estimado)', 'dinero'),
    columna('ajusteOtras', 'Ajuste del cierre en otras salidas', 'dinero'),
    columna('deterioroOtros', 'Deterioro de lo no vendido', 'dinero'),
    columna('marca', 'Observación'),
  ],
  sumar: ['ingresos', 'costoVendido', 'ajusteVendido', 'deterioroVendido', 'margen', 'ajusteOtras', 'deterioroOtros'],
  notas: [
    NOTA_DE_ALCANCE,
    'Ingresos: las ventas vigentes del período de lo que salió de los lotes del ciclo, en quetzales y sin IVA, con la regla de Ventas y cobros (régimen copiado en la venta: con el general se quita el IVA de las líneas gravadas; con el pequeño contribuyente y los demás regímenes cuenta el total; se convierte con el tipo de cambio de la venta). Restan las devoluciones de venta, con su costo, en la fecha de la devolución. Las notas de crédito sin devolución se restarán cuando llegue VCJ-14. La retención de IVA del comprador no rebaja el ingreso.',
    'La existencia estimada no es ingreso: es lo que sigue en bodega o en camino entre bodegas por el precio de referencia, que no lleva IVA.',
    'No salen los ciclos cerrados antes del período que no tuvieron movimiento en él ni tienen existencia.',
    'Margen realizado: ingresos menos el costo de lo vendido (al costo de su salida) menos el ajuste del cierre sobre lo vendido (en la fecha del ajuste) y menos el deterioro de lo vendido.',
    'Mientras el ciclo está abierto, el costo de lo vendido es provisional. Al cerrarlo, la diferencia con el costo real que toca a lo ya vendido sale en "Ajuste del cierre sobre lo vendido", en la fecha del ajuste. Lo que toca a consumos, retiros y otras salidas no entra en este margen.',
    'El ajuste del cierre se reparte salida por salida, con el mismo cálculo de Inventarios.',
    'El margen resta el deterioro de lo ya vendido. El de lo que sigue en bodega o salió por otra causa va aparte.',
    ...NOTAS_DEL_DETERIORO,
  ],
  async leer({ consultas, parametros }, { operador, filtro, vista }) {
    const unidad = await parametros.unidadDeSuperficie(operador);
    const tasaDeIva = await parametros.tasaDeIva(operador);
    const pedido = { ...filtro, unidad, tasaDeIva, incluyeTransito: vista.veTodasLasBodegas };
    const ofrece = { libro: vista.libro === 'permitido', bancos: vista.bancos === 'permitido' };
    const [filas, porParcela, sinAsignar] = await Promise.all([
      consultas.rentabilidad(pedido),
      consultas.rentabilidadPorParcela(pedido),
      consultas.lineasSinAsignar(filtro, ofrece),
    ]);
    const notas =
      vista.ventas === 'modulo_apagado' ? ['Sin Ventas y cobros solo se muestra la rentabilidad estimada.'] : [];
    const delCiclo = sinAjustesParciales(filas, CON_EL_AJUSTE, vista);
    return {
      filas: delCiclo.filas,
      sinTotal: delCiclo.vaciadas,
      notas: [...notas, ...sinTransito(vista), ...leyendaDeBodegas(vista), ...delCiclo.leyenda],
      secciones: [seccionPorParcela(porParcela, unidad, vista), seccionDeLineasSinAsignar(sinAsignar, ofrece)],
    };
  },
};
