import { CUENTAS_DE_ACTIVO, CUENTAS_DE_PASIVO_Y_PATRIMONIO } from './nomenclatura-de-balance.js';
import { CUENTAS_DE_COSTOS_Y_GASTOS, CUENTAS_DE_INGRESOS } from './nomenclatura-de-resultados.js';
import { lineasDe } from './lineas.js';

/** Los títulos de lo que cada línea dice, en su orden. */
const TITULOS = [
  'Código',
  'Nombre',
  'Es de detalle',
  'Naturaleza',
  'Tipo',
  'Rubro',
  'Corriente',
  'Clase de flujo',
  'Pide tercero',
  'Tratamiento fiscal',
];

/** Lo que es igual en todas: ninguna es monetaria ni pide centro de costo, y «de control» la marca el enlace. */
const CONSTANTES = { 'Es monetaria': 'No', 'Pide centro de costo': 'No', 'Es de control': 'No', Activa: 'Sí' };

/** Cada cuenta sugerida como los valores de su fila, por el título de la columna; las superiores van primero. */
export const NOMENCLATURA_SUGERIDA: ReadonlyArray<Readonly<Record<string, string>>> = [
  CUENTAS_DE_ACTIVO,
  CUENTAS_DE_PASIVO_Y_PATRIMONIO,
  CUENTAS_DE_INGRESOS,
  CUENTAS_DE_COSTOS_Y_GASTOS,
]
  .flatMap(lineasDe)
  .map((celdas) => ({ ...Object.fromEntries(TITULOS.map((titulo, i) => [titulo, celdas[i] ?? ''])), ...CONSTANTES }));
