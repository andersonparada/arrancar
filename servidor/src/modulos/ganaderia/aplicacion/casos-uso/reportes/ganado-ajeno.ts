import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Propiedad } from '../../../dominio/datos-del-animal.js';
import { exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import { armarGanadoAjeno, type FilaDeGanadoAjeno } from '../../../dominio/ganado-ajeno.js';
import { diasEntre } from '../../../dominio/ganancia-diaria.js';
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
  totalDeCabezasMes: number;
  totalDeCriasAlPie: number;
  soloFincasAsignadas: boolean;
  /** Hubo cabezas ajenas en lotes por cabezas, que este reporte no cuenta. */
  noIncluyeLotes: boolean;
}

const coincide = (fila: FilaDeGanadoAjeno, texto: string | undefined): boolean =>
  !texto || (fila.propietario ?? '').toLowerCase().includes(texto.toLowerCase());

function totalesDe(filas: readonly FilaDeGanadoAjeno[]) {
  const totalDeCabezasDia = filas.reduce((suma, fila) => suma + fila.cabezasDia, 0);
  return {
    totalDeCabezasDia,
    totalDeCabezasMes: Math.round((totalDeCabezasDia / 30) * 100) / 100,
    totalDeCriasAlPie: filas.reduce((suma, fila) => suma + fila.criasAlPie, 0),
  };
}

/** Reporte «Ganado ajeno en la finca» (§13): cabezas, cabezas-día y cabezas-mes por propietario, con el desglose por categoría, las crías al pie aparte y el detalle por animal, para que Ventas y cobros facture el pastaje. */
export class GanadoAjenoReporte implements ReporteDeGanaderia<FiltroDeGanadoAjeno, GanadoAjenoDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Los que quedan al final del periodo o se movieron dentro de él. */
  private async hayLotesAjenos(fincas: Set<string>, { desde, hasta }: FiltroDeGanadoAjeno): Promise<boolean> {
    const { hato } = this.dependencias;
    const esAjeno = (f: { loteId?: string | null; propiedad: Propiedad }) => !!f.loteId && f.propiedad !== 'propio';
    for (const localidadId of fincas) {
      if ((await hato.deLaFinca(localidadId, hasta)).some(esAjeno)) return true;
    }
    const movidas = await hato.movimientosEntre(desde, hasta);
    return movidas.some((m) => esAjeno(m) && fincas.has(m.localidadId));
  }

  ejecutar(operador: Operador, filtro: FiltroDeGanadoAjeno): Promise<GanadoAjenoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPeriodo(filtro.desde, filtro.hasta);
      const fincas = await fincasDelReporte(this.dependencias, filtro.localidadId);
      const tramos = (await consultas.ganadoAjeno(filtro.desde, filtro.hasta)).filter((t) => fincas.has(t.localidadId));
      const filas = armarGanadoAjeno(tramos)
        .filter((fila) => coincide(fila, filtro.propietario))
        .map((fila) => ({ ...fila, localidadNombre: fincas.get(fila.localidadId)?.nombre ?? '' }))
        .sort(
          (a, b) =>
            a.localidadNombre.localeCompare(b.localidadNombre) ||
            (a.propietario ?? '').localeCompare(b.propietario ?? ''),
        );
      return {
        noIncluyeLotes: await this.hayLotesAjenos(new Set(fincas.keys()), filtro),
        desde: filtro.desde,
        hasta: filtro.hasta,
        dias: diasEntre(filtro.desde, filtro.hasta) + 1,
        filas,
        ...totalesDe(filas),
        soloFincasAsignadas: await consultas.alcanceLimitado(),
      };
    });
  }
}
