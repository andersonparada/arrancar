import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import { diasEntre } from '../../../dominio/ganancia-diaria.js';
import type { FilaDeGanadoAjeno } from '../../puertos/consultas-de-reportes.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeGanadoAjeno {
  desde: string;
  hasta: string;
  localidadId?: string | undefined;
  /** Texto que contiene el nombre del propietario (sin importar mayúsculas). */
  propietario?: string | undefined;
}

export interface FilaDeGanadoAjenoDto extends FilaDeGanadoAjeno {
  localidadNombre: string;
}

export interface GanadoAjenoDto {
  desde: string;
  hasta: string;
  dias: number;
  filas: FilaDeGanadoAjenoDto[];
  totalDeCabezasDia: number;
  soloFincasAsignadas: boolean;
}

const coincide = (fila: FilaDeGanadoAjeno, texto: string | undefined): boolean =>
  !texto || (fila.propietario ?? '').toLowerCase().includes(texto.toLowerCase());

/** Reporte «Ganado ajeno en la finca» (§13): cabezas y cabezas-día por propietario, para que Ventas y cobros facture el pastaje. */
export class GanadoAjenoReporte implements ReporteDeGanaderia<FiltroDeGanadoAjeno, GanadoAjenoDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeGanadoAjeno): Promise<GanadoAjenoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPeriodo(filtro.desde, filtro.hasta);
      const fincas = await fincasDelReporte(this.dependencias, filtro.localidadId);
      const filas = (await consultas.ganadoAjeno(filtro.desde, filtro.hasta))
        .filter((fila) => fincas.has(fila.localidadId) && coincide(fila, filtro.propietario))
        .map((fila) => ({ ...fila, localidadNombre: fincas.get(fila.localidadId)?.nombre ?? '' }))
        .sort(
          (a, b) =>
            a.localidadNombre.localeCompare(b.localidadNombre) ||
            (a.propietario ?? '').localeCompare(b.propietario ?? ''),
        );
      return {
        desde: filtro.desde,
        hasta: filtro.hasta,
        dias: diasEntre(filtro.desde, filtro.hasta) + 1,
        filas,
        totalDeCabezasDia: filas.reduce((suma, fila) => suma + fila.cabezasDia, 0),
        soloFincasAsignadas: await consultas.alcanceLimitado(),
      };
    });
  }
}
