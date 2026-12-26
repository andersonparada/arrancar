import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';

/** La suma de todos los ciclos por cada destino, en el orden en que aparecen. */
export function totalesPorDestino(filas: readonly FilaDeReporte[]): FilaDeReporte[] {
  const totales = new Map<string, number>();
  for (const { destino, monto } of filas) {
    totales.set(String(destino), (totales.get(String(destino)) ?? 0) + aCentavos(String(monto)));
  }
  return [...totales].map(([destino, centavos]) => ({ destino, monto: deCentavos(centavos) }));
}

const resumen = (filas: readonly FilaDeReporte[]): SeccionLeida => ({
  clave: 'por-destino',
  titulo: 'Total por destino',
  columnas: [columna('destino', 'Destino'), columna('monto', 'Deterioro', 'dinero')],
  filas: totalesPorDestino(filas),
  sumar: ['monto'],
  notas: [],
});

/**
 * El deterioro que midieron los cierres, repartido por a dónde había ido la producción (CU-CT-f). Sirve para la
 * conciliación del impuesto sobre la renta: informa el destino y no dice qué es deducible.
 */
export const deterioroPorDestino: DefinicionDeReporte = {
  clave: 'deterioro-por-destino',
  titulo: 'Deterioro del cierre por destino',
  conMontos: true,
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cultivo', 'Cultivo'),
    columna('fecha', 'Fecha del cierre', 'fecha'),
    columna('destino', 'Destino'),
    columna('monto', 'Deterioro', 'dinero'),
  ],
  sumar: ['monto'],
  notas: [
    NOTA_DE_ALCANCE,
    'Deterioro es el costo que el precio de venta no alcanza a cubrir. Aquí están los ciclos cerrados cuya fecha de cierre cae en el período.',
    'Es una foto a la fecha del cierre: lo que se venda, se anule o se devuelva después no la cambia.',
    'Muestra a dónde fue cada parte para la conciliación del impuesto sobre la renta; no dice qué es deducible: revíselo con su contador.',
  ],
  async leer({ consultas }, { filtro }) {
    const filas = await consultas.deterioroPorDestino(filtro);
    return { filas, secciones: filas.length > 0 ? [resumen(filas)] : [] };
  },
};
