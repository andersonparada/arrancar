import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import type { ReporteDeCartera } from './reportes-de-cartera.rutas.js';

/** Lo que un reporte pone en su Excel: columnas (algunas dependen de la configuración), filas y notas aparte. */
export interface HojaDeReporte {
  columnas: Columna[];
  filas: object[];
  notas: string[];
}

const noSeImporta = (): never => {
  throw new Error('Los reportes de cartera no se importan.');
};

/** El Excel de un reporte, con el mismo filtro que la pantalla. */
export function excelDeReporte<Filtro>(
  nombre: string,
  armar: (operador: Operador, filtro: Filtro) => Promise<HojaDeReporte>,
): ReporteDeCartera['excel'] {
  return {
    async exportar(operador, filtro) {
      const { columnas, filas, notas } = await armar(operador, filtro as Filtro);
      return crearIntercambio<object, never>({
        nombre,
        columnas,
        notasDeInstrucciones: notas,
        validar: () => ({ errores: [] }),
        listar: () => Promise.resolve(filas),
        soloExportar: true,
        crear: noSeImporta,
      }).exportar(operador);
    },
    plantilla: noSeImporta,
    importar: noSeImporta,
  };
}
