import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosFiscalesDeBaja } from '../../../dominio/avisos-fiscales-de-baja.js';
import { exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import type { TipoDeBaja } from '../../../dominio/tipos-de-salida.js';
import type { BajaDto } from '../../dto/baja.dto.js';
import { bajaConSoporte } from '../bajas/fichas-de-bajas.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeBajasConSoporte {
  desde: string;
  hasta: string;
  tipo?: TipoDeBaja | undefined;
  localidadId?: string | undefined;
}

export interface BajaDelReporteDto extends BajaDto {
  /** En el régimen general, la pérdida sin soporte (o el extravío) puede causar IVA por faltante; fuera de él, siempre falso. */
  posibleIvaPorFaltante: boolean;
}

export interface BajasConSoporteDto {
  desde: string;
  hasta: string;
  bajas: BajaDelReporteDto[];
  /** Cuántas no tienen el soporte que pide la ley (débil o sin soporte). */
  sinSoporteSuficiente: number;
}

const CODIGOS_DE_IVA = new Set(['iva_por_faltante', 'extravio_gravado']);

/** Un tope alto para que el reporte no corte la lista sin avisar (la pantalla de bajas muestra 500). */
const MAXIMO_DE_BAJAS = 5000;

/** Reporte «Bajas con su soporte» (§13): muertes, robos y demás salidas con su causa, documentos y aviso de IVA por faltante. */
export class BajasConSoporteReporte implements ReporteDeGanaderia<FiltroDeBajasConSoporte, BajasConSoporteDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeBajasConSoporte): Promise<BajasConSoporteDto> {
    const { unidadDeTrabajo, bajas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPeriodo(filtro.desde, filtro.hasta);
      if (filtro.localidadId) await fincasDelReporte(this.dependencias, filtro.localidadId);
      const leidas = await bajas.listar({ ...filtro, estado: 'vigente', limite: MAXIMO_DE_BAJAS });
      const filas = await this.conAvisoDeIva(operador, leidas.map(bajaConSoporte));
      return {
        desde: filtro.desde,
        hasta: filtro.hasta,
        bajas: filas,
        sinSoporteSuficiente: filas.filter((b) => b.soporte === 'debil' || b.soporte === 'sin_soporte').length,
      };
    });
  }

  private async conAvisoDeIva(operador: Operador, bajas: BajaDto[]): Promise<BajaDelReporteDto[]> {
    const regimen = new Map<string, boolean>();
    const resultado: BajaDelReporteDto[] = [];
    for (const baja of bajas) {
      if (!regimen.has(baja.fecha))
        regimen.set(baja.fecha, await this.dependencias.regimen.esGeneral(operador, baja.fecha));
      const avisos = avisosFiscalesDeBaja({
        tipo: baja.tipo,
        soporte: baja.soporte,
        regimenGeneral: regimen.get(baja.fecha) === true,
      });
      resultado.push({ ...baja, posibleIvaPorFaltante: avisos.some((aviso) => CODIGOS_DE_IVA.has(aviso.codigo)) });
    }
    return resultado;
  }
}
