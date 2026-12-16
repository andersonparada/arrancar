import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosFiscalesDeBaja } from '../../../dominio/avisos-fiscales-de-baja.js';
import { exigirListaCompleta, exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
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
  /** El operador no ve todas las fincas: el encabezado dice «Solo las fincas asignadas» (§13). */
  soloFincasAsignadas: boolean;
}

const CODIGOS_DE_IVA = new Set(['iva_por_faltante', 'extravio_gravado']);

/** Con más bajas que esto el reporte se rechaza y pide el período en partes: nunca entrega una lista cortada. */
const MAXIMO_DE_BAJAS = 5000;

/** Reporte «Bajas con su soporte» (§13): muertes, robos y demás salidas con su causa, documentos y aviso de IVA por faltante. */
export class BajasConSoporteReporte implements ReporteDeGanaderia<FiltroDeBajasConSoporte, BajasConSoporteDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeBajasConSoporte): Promise<BajasConSoporteDto> {
    const { unidadDeTrabajo, bajas, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPeriodo(filtro.desde, filtro.hasta);
      if (filtro.localidadId) await fincasDelReporte(this.dependencias, filtro.localidadId);
      const pedido = { ...filtro, estado: 'vigente' as const, limite: MAXIMO_DE_BAJAS + 1 };
      const leidas = exigirListaCompleta(await bajas.listar(pedido), MAXIMO_DE_BAJAS, 'bajas');
      const filas = await this.conAvisoDeIva(operador, leidas.map(bajaConSoporte));
      return {
        desde: filtro.desde,
        hasta: filtro.hasta,
        bajas: filas,
        sinSoporteSuficiente: filas.filter((b) => b.soporte === 'debil' || b.soporte === 'sin_soporte').length,
        soloFincasAsignadas: await consultas.alcanceLimitado(),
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
