import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { HojaAdicional } from '../../core/intercambio/aplicacion/intercambio-de-recurso.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import type { ReporteDeCartera } from './reportes-de-cartera.rutas.js';

/** Lo que un reporte pone en su Excel: columnas (algunas dependen de la configuración), filas y notas aparte. */
export interface HojaDeReporte {
  columnas: Columna[];
  filas: object[];
  notas: string[];
  /** Lo que no se puede mezclar con las filas del reporte. */
  hojasAdicionales?: HojaAdicional[];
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
      const { columnas, filas, notas, hojasAdicionales = [] } = await armar(operador, filtro as Filtro);
      return crearIntercambio<object, never>({
        nombre,
        columnas,
        notasDeInstrucciones: notas,
        hojasAdicionales,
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
