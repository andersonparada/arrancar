import type { FilaDeReporte } from '../dto/reporte.dto.js';
import type { UnidadDeReporte } from '../../dominio/unidad-de-reporte.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import { leyendaDeBodegas, sinRazonesParciales } from './cifras-por-bodega.js';
import { columnasConUnidad } from './superficie-de-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';

const COLUMNAS = [
  columna('anio', 'Año de siembra'),
  columna('cultivo', 'Cultivo'),
  columna('variedad', 'Variedad'),
  columna('ciclo', 'Ciclo'),
  columna('superficie', 'Superficie sembrada', 'cantidad'),
  columna('hectareas', 'Hectáreas sembradas', 'cantidad'),
  columna('cosechado', 'Cosechado en el período (principal)', 'cantidad'),
  columna('unidadDeCosecha', 'Unidad de la cosecha'),
  columna('rendimiento', 'Rendimiento', 'cantidad'),
];

const COLUMNAS_POR_PARCELA = [
  columna('ciclo', 'Ciclo'),
  columna('parcela', 'Parcela'),
  columna('superficie', 'Superficie sembrada', 'cantidad'),
  columna('hectareas', 'Hectáreas sembradas', 'cantidad'),
  columna('cosechado', 'Cosechado en el período (principal)', 'cantidad'),
  columna('unidadDeCosecha', 'Unidad de la cosecha'),
  columna('rendimiento', 'Rendimiento', 'cantidad'),
];

const seccionPorParcela = (filas: FilaDeReporte[], unidad: UnidadDeReporte): SeccionLeida => ({
  clave: 'por-parcela',
  titulo: 'Rendimiento por parcela',
  columnas: columnasConUnidad(COLUMNAS_POR_PARCELA, unidad),
  filas,
  notas: [
    'Lo cosechado sin decir de qué parcela salió va en «Sin parcela» y no se reparte: su rendimiento queda vacío.',
  ],
});

/** Cosechado por unidad de superficie de cada ciclo con cosecha en el período, por año, cultivo y variedad; y por parcela. */
export const rendimientos: DefinicionDeReporte = {
  clave: 'rendimientos',
  titulo: 'Rendimientos',
  conMontos: false,
  alcances: ['bodegas'],
  columnas: COLUMNAS,
  sumar: [],
  notas: [NOTA_DE_ALCANCE],
  async leer({ consultas, parametros }, { operador, filtro, vista }) {
    const unidad = await parametros.unidadDeSuperficie(operador);
    const pedido = { ...filtro, unidad };
    const [filas, porParcela] = await Promise.all([
      consultas.rendimientos(pedido),
      consultas.rendimientosPorParcela(pedido),
    ]);
    return {
      filas: sinRazonesParciales(filas, ['rendimiento'], vista),
      columnas: columnasConUnidad(COLUMNAS, unidad),
      secciones: [seccionPorParcela(sinRazonesParciales(porParcela, ['rendimiento'], vista), unidad)],
      notas: [
        ...leyendaDeBodegas(vista),
        `La cantidad está en la unidad base del producto; el rendimiento es por ${unidad.nombre} (la unidad que la empresa usa en Parcelas).`,
      ],
    };
  },
};
