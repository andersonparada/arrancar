import type { FilaDeReporte, VistaDeReporte } from '../dto/reporte.dto.js';
import type { UnidadDeReporte } from '../../dominio/unidad-de-reporte.js';
import { sinAjustesParciales, sinRazonesParciales } from './cifras-por-bodega.js';
import { hayPendiente, notaDeNoPedir } from './cosecha-sin-parcela.js';
import { columna } from './definicion-de-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';
import { subtotalesPorCiclo } from './subtotales-por-ciclo.js';
import { columnasConUnidad } from './superficie-de-reporte.js';
import {
  columnasSegunVentas,
  NOTA_DEL_CUADRE_DEL_DETERIORO,
  type VentasDelReporte,
} from './ventas-de-la-rentabilidad.js';

const COLUMNAS_POR_PARCELA = [
  columna('ciclo', 'Ciclo'),
  columna('parcela', 'Parcela'),
  // Delante del dinero: es la cifra que se busca y en una pantalla de 1366 px debe verse sin desplazarse.
  columna('cosechado', 'Cosechado (principal, gestión)', 'cantidad'),
  columna('costoPorUnidad', 'Costo por unidad cosechada (gestión)', 'dinero'),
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

/** Qué es el deterioro: va en las dos secciones. */
export const NOTA_DEL_DETERIORO =
  'Deterioro es el costo que el precio de venta no alcanza a cubrir. No es producto dañado ni merma.';

const NOTA_DEL_MARGEN_POR_PARCELA =
  'Es información de gestión, no contable. El margen realizado de cada parcela es su ingreso del período menos el costo de lo vendido del período, menos el ajuste del cierre sobre lo vendido y menos el deterioro de lo vendido, repartidos con los mismos pesos: la parcela de la cosecha del lote y, si no se sabe, la superficie sembrada (marca «repartido por superficie»). La suma por parcela es el margen del ciclo de este reporte.';

/** Sin ventas no hay margen que explicar: la nota no lo nombra. */
const notasPorParcela = ({ seMuestran }: VentasDelReporte): string[] => [
  `Información de gestión: compara el costo de cada parcela con lo que cosechó${seMuestran ? '; no es margen del período' : ''}. El costo acumulado llega hasta «hasta»: lo directo es lo que el origen (labores, jornales, aplicaciones) ligó a la parcela y el resto del ciclo se reparte por superficie. Una parcela con costo y sin cosecha (granizo, plantación perdida) sale marcada «Sin cosecha»${seMuestran ? ', sin margen del período' : ''}: la que perdió toda su superficie sale marcada «Pérdida total». El costo neto de cada parcela, es decir su costo menos lo registrado como pérdida (repartida por la superficie de cada parcela en la pérdida), va dentro del costo de los lotes del ciclo. Lo perdido se reconoció como gasto al registrar la pérdida. El costo por unidad cosechada se calcula sobre el costo neto. Lo cosechado sin parcela sale en «Sin parcela».`,
  '«Parte de la cosecha sin parcela»: la parcela tiene cosecha anotada y otra parte del ciclo no dice de qué parcela salió. «Cosecha sin parcela»: la parcela no tiene cosecha anotada y el ciclo tiene cosecha sin decir de qué parcela salió.',
];

const SIN_PROMEDIO =
  'El costo por unidad no se calcula porque no se sabe cuánto dio cada parcela; vea el promedio en el subtotal del ciclo.';

/** Las notas que dependen de lo que trae el reporte: las cifras vacías por cosecha sin parcela y la renta en especie. */
function notasDeLoLeido(
  filas: FilaDeReporte[],
  { ventas, pideLaParcela }: { ventas: VentasDelReporte; pideLaParcela: boolean },
): string[] {
  const estimado = ventas.seMuestran
    ? `El ingreso y el margen de la parcela incluyen una parte estimada por superficie. ${SIN_PROMEDIO}`
    : SIN_PROMEDIO;
  const conRenta = filas.some((fila) => fila.conRenta === 'si');
  return [
    ...(hayPendiente(filas) ? [estimado] : []),
    ...notaDeNoPedir(filas, pideLaParcela),
    ...(conRenta
      ? [
          'La renta que se paga con cosecha se reparte por superficie entre todas las parcelas del ciclo, también las propias.',
        ]
      : []),
  ];
}

export interface PedidoDeLaSeccion {
  unidad: UnidadDeReporte;
  vista: VistaDeReporte;
  ventas: VentasDelReporte;
  pideLaParcela: boolean;
}

/** La rentabilidad por parcela: el margen reparte el costo de lo vendido con los pesos del ingreso (opción C del contador). */
export function seccionPorParcela(porParcela: FilaDeReporte[], pedido: PedidoDeLaSeccion): SeccionLeida {
  const { unidad, vista, ventas } = pedido;
  const { filas, vaciadas } = sinAjustesParciales(porParcela, ['ajusteVendido', 'deterioroVendido', 'margen'], vista);
  const ciclosVaciados = new Set(porParcela.filter((fila) => fila.conAjuste === 'si').map((fila) => fila.ciclo));
  return {
    clave: 'por-parcela',
    titulo: 'Rentabilidad por parcela',
    columnas: columnasSegunVentas(columnasConUnidad(COLUMNAS_POR_PARCELA, unidad), ventas),
    filas: sinRazonesParciales(filas, ['costoPorUnidad'], vista),
    sumar: TOTALES_POR_PARCELA,
    sinTotal: vaciadas,
    subtotales: subtotalesPorCiclo({
      ...{ filas, sumar: TOTALES_POR_PARCELA, vaciadas, ciclosVaciados },
      veTodasLasBodegas: vista.veTodasLasBodegas,
    }),
    notas: [...notasFijas(ventas), ...notasDeLoLeido(porParcela, pedido)],
  };
}

const notasFijas = (ventas: VentasDelReporte): string[] =>
  ventas.seMuestran
    ? [NOTA_DEL_MARGEN_POR_PARCELA, ...notasPorParcela(ventas), NOTA_DEL_DETERIORO, NOTA_DEL_CUADRE_DEL_DETERIORO]
    : notasPorParcela(ventas);
