import type { SeccionDeReporte } from '../dto/reporte.dto.js';
import type { UnidadDeReporte } from '../../dominio/unidad-de-reporte.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import { seccionDeLineasSinAsignar } from './secciones-comunes.js';
import { leyendaDeBodegas, sinAjustesParciales, sinRazonesParciales } from './cifras-por-bodega.js';
import { columnasConUnidad } from './superficie-de-reporte.js';

const COLUMNAS_POR_PARCELA = [
  columna('ciclo', 'Ciclo'),
  columna('parcela', 'Parcela'),
  columna('superficie', 'Superficie sembrada', 'cantidad'),
  columna('ingresos', 'Ingresos realizados', 'dinero'),
  columna('costoVendido', 'Costo de lo vendido', 'dinero'),
  columna('ajusteVendido', 'Ajuste del cierre sobre lo vendido', 'dinero'),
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

/** La rentabilidad por parcela: el margen reparte el costo de lo vendido con los pesos del ingreso (opción C del contador). */
const seccionPorParcela = (filas: SeccionDeReporte['filas'], unidad: UnidadDeReporte): SeccionDeReporte => ({
  clave: 'por-parcela',
  titulo: 'Rentabilidad por parcela',
  columnas: columnasConUnidad(COLUMNAS_POR_PARCELA, unidad),
  filas,
  notas: [
    'Es información de gestión, no contable. El margen realizado de cada parcela es su ingreso del período menos el costo de lo vendido del período y menos el ajuste del cierre sobre lo vendido, repartidos con los mismos pesos: la parcela de la cosecha del lote y, si no se sabe, la superficie sembrada (marca «repartido por superficie»). La suma por parcela es el margen del ciclo de este reporte (NIIF para las Pymes 13.20).',
    'Información de gestión: compara el costo de cada parcela con lo que cosechó; no es margen del período. El costo acumulado llega hasta «hasta»: lo directo es lo que el origen (labores, jornales, aplicaciones) ligó a la parcela y el resto del ciclo se reparte por superficie (NIIF para las Pymes 13.10). Una parcela con costo y sin cosecha (granizo, plantación perdida) sale marcada «Sin cosecha», sin margen del período: la que perdió toda su superficie sale marcada «Pérdida total». El costo neto de cada parcela, es decir su costo menos lo registrado como pérdida (repartida por la superficie de cada parcela en la pérdida), va dentro del costo de los lotes del ciclo. Lo perdido se reconoció como gasto al registrar la pérdida (NIIF para las Pymes 13.13 (a)). El costo por unidad cosechada se calcula sobre el costo neto. Lo cosechado sin parcela sale en «Sin parcela».',
  ],
});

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
    columna('margen', 'Margen realizado', 'dinero'),
    columna('existenciaEstimada', 'Existencia al precio de referencia, sin IVA (estimado)', 'dinero'),
    columna('ajusteOtras', 'Ajuste del cierre en otras salidas', 'dinero'),
    columna('deterioro', 'Deterioro del ciclo', 'dinero'),
    columna('marca', 'Observación'),
  ],
  sumar: ['ingresos', 'costoVendido', 'ajusteVendido', 'margen', 'ajusteOtras', 'deterioro'],
  notas: [
    NOTA_DE_ALCANCE,
    'Ingresos: las ventas vigentes del período de lo que salió de los lotes del ciclo, en quetzales y sin IVA, con la regla de Ventas y cobros (régimen copiado en la venta: con el general se quita el IVA de las líneas gravadas; con el pequeño contribuyente y los demás regímenes cuenta el total; se convierte con el tipo de cambio de la venta). Restan las devoluciones de venta, con su costo, en la fecha de la devolución. Las notas de crédito sin devolución se restarán cuando llegue VCJ-14. La retención de IVA del comprador no rebaja el ingreso.',
    'La existencia estimada no es ingreso: es lo que sigue en bodega por el precio de referencia, que no lleva IVA.',
    'Margen realizado: ingresos menos el costo de lo vendido (al costo de su salida) y menos el ajuste del cierre sobre lo vendido, en la fecha del ajuste.',
    'Mientras el ciclo está abierto, el costo de lo vendido es provisional. Al cerrarlo, la diferencia con el costo real que toca a lo ya vendido sale en "Ajuste del cierre sobre lo vendido", en la fecha del ajuste. Lo que toca a consumos, retiros y otras salidas no entra en este margen.',
    'El ajuste del cierre se reparte por cantidad entre lo vendido y las demás salidas.',
    'El margen no incluye el deterioro del ciclo; si la cosecha ya se vendió, parte de él corresponde a lo vendido.',
  ],
  async leer({ consultas, parametros }, { operador, filtro, vista }) {
    const unidad = await parametros.unidadDeSuperficie(operador);
    const pedido = { ...filtro, unidad, tasaDeIva: await parametros.tasaDeIva(operador) };
    const ofrece = { libro: vista.libro === 'permitido', bancos: vista.bancos === 'permitido' };
    const [filas, porParcela, sinAsignar] = await Promise.all([
      consultas.rentabilidad(pedido),
      consultas.rentabilidadPorParcela(pedido),
      consultas.lineasSinAsignar(filtro, ofrece),
    ]);
    const notas =
      vista.ventas === 'modulo_apagado' ? ['Sin Ventas y cobros solo se muestra la rentabilidad estimada.'] : [];
    const delCiclo = sinAjustesParciales(filas, ['ajusteVendido', 'margen', 'ajusteOtras'], vista);
    const deParcelas = sinAjustesParciales(porParcela, ['ajusteVendido', 'margen'], vista);
    return {
      filas: delCiclo.filas,
      sinTotal: delCiclo.vaciadas,
      notas: [...notas, ...leyendaDeBodegas(vista), ...delCiclo.leyenda],
      secciones: [
        seccionPorParcela(sinRazonesParciales(deParcelas.filas, ['costoPorUnidad'], vista), unidad),
        seccionDeLineasSinAsignar(sinAsignar, ofrece),
      ],
    };
  },
};
