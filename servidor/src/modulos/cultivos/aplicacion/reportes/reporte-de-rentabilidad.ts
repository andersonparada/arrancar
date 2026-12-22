import type { SeccionDeReporte } from '../dto/reporte.dto.js';
import type { UnidadDeReporte } from '../../dominio/unidad-de-reporte.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import { seccionDeLineasSinAsignar } from './secciones-comunes.js';
import { columnasConUnidad } from './superficie-de-reporte.js';

const COLUMNAS_POR_PARCELA = [
  columna('ciclo', 'Ciclo'),
  columna('parcela', 'Parcela'),
  columna('superficie', 'Superficie sembrada', 'cantidad'),
  columna('ingresos', 'Ingresos realizados', 'dinero'),
  columna('costoDirecto', 'Costo directo de la parcela', 'dinero'),
  columna('costoRepartido', 'Costo repartido por superficie', 'dinero'),
  columna('resultado', 'Resultado (ingresos menos costos)', 'dinero'),
  columna('marca', 'Cifras repartidas'),
];

/** La rentabilidad por parcela (opción a): lo directo a su parcela y el resto del ciclo repartido por superficie. */
const seccionPorParcela = (filas: SeccionDeReporte['filas'], unidad: UnidadDeReporte): SeccionDeReporte => ({
  clave: 'por-parcela',
  titulo: 'Rentabilidad por parcela',
  columnas: columnasConUnidad(COLUMNAS_POR_PARCELA, unidad),
  filas,
  notas: [
    'Es información de gestión, no contable: el costo directo es el que el origen (labores, jornales, aplicaciones) ligó a la parcela y el resto del costo del ciclo se reparte por la superficie sembrada de cada parcela (base racional, NIIF para las Pymes 13.10). El ingreso va a la parcela de la cosecha del lote y, si no se sabe, se reparte por superficie. Toda cifra repartida lleva su marca.',
    'Compara lo vendido en el período con el costo real del ciclo hasta «hasta»; lo que sigue en bodega no cuenta como ingreso.',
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
    columna('margen', 'Margen realizado', 'dinero'),
    columna('existenciaEstimada', 'Existencia al precio de referencia, sin IVA (estimado)', 'dinero'),
    columna('deterioro', 'Deterioro del ciclo', 'dinero'),
  ],
  sumar: ['ingresos', 'costoVendido', 'margen', 'deterioro'],
  notas: [
    NOTA_DE_ALCANCE,
    'Ingresos: las ventas vigentes del período de lo que salió de los lotes del ciclo, en quetzales y sin IVA, con la regla de Ventas y cobros (régimen copiado en la venta: con el general se quita el IVA de las líneas gravadas; con el pequeño contribuyente y los demás regímenes cuenta el total; se convierte con el tipo de cambio de la venta). Restan las devoluciones de venta, con su costo, en la fecha de la devolución. Las notas de crédito sin devolución se restarán cuando llegue VCJ-14. La retención de IVA del comprador no rebaja el ingreso.',
    'La existencia estimada no es ingreso: es lo que sigue en bodega por el precio de referencia, que no lleva IVA.',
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
    const notas = vista.ventasActivas ? [] : ['Sin Ventas y cobros solo se muestra la rentabilidad estimada.'];
    return {
      filas,
      notas,
      secciones: [seccionPorParcela(porParcela, unidad), seccionDeLineasSinAsignar(sinAsignar, ofrece)],
    };
  },
};
