import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirListaCompleta, exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeGuias {
  desde: string;
  hasta: string;
  localidadId?: string | undefined;
  /** Solo las que no traen guía. */
  sinGuia?: boolean | undefined;
}

export type OrigenDeGuia = 'compra' | 'venta' | 'traslado';

export interface FilaDeGuiaDto {
  origen: OrigenDeGuia;
  referenciaId: string;
  /** El número de la compra, venta o traslado. */
  numero: string;
  fecha: string;
  cabezas: number;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  /** Un traslado entre fincas y una venta o compra sin guía son lo que revisa el cruce de control (dictamen §7). */
  tieneGuia: boolean;
}

export interface GuiasDeMovilizacionDto {
  desde: string;
  hasta: string;
  filas: FilaDeGuiaDto[];
  sinGuia: number;
  /** El operador no ve todas las fincas: el encabezado dice «Solo las fincas asignadas» (§13). */
  soloFincasAsignadas: boolean;
}

const MAXIMO_POR_CLASE = 2000;

const numeroDe = (anio: number, numero: number): string => anioConNumero(anio, numero);

/** Reporte «Guías de movilización» (§13): compras, ventas y traslados entre fincas, con y sin guía. */
export class GuiasDeMovilizacionReporte implements ReporteDeGanaderia<FiltroDeGuias, GuiasDeMovilizacionDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeGuias): Promise<GuiasDeMovilizacionDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPeriodo(filtro.desde, filtro.hasta);
      if (filtro.localidadId) await fincasDelReporte(this.dependencias, filtro.localidadId);
      const todas = [
        ...(await this.compras(filtro)),
        ...(await this.ventas(filtro)),
        ...(await this.traslados(filtro)),
      ];
      const filas = todas
        .filter((fila) => !filtro.sinGuia || !fila.tieneGuia)
        .sort((a, b) => b.fecha.localeCompare(a.fecha) || a.origen.localeCompare(b.origen));
      return {
        ...{ desde: filtro.desde, hasta: filtro.hasta, filas, sinGuia: filas.filter((f) => !f.tieneGuia).length },
        soloFincasAsignadas: await this.dependencias.consultas.alcanceLimitado(),
      };
    });
  }

  private async compras({ sinGuia, ...filtro }: FiltroDeGuias): Promise<FilaDeGuiaDto[]> {
    const pedido = { ...filtro, estado: 'vigente' as const, limite: MAXIMO_POR_CLASE + 1 };
    const compras = exigirListaCompleta(await this.dependencias.compras.listar(pedido), MAXIMO_POR_CLASE, 'compras');
    return compras.map((c) => ({
      ...{ origen: 'compra' as const, referenciaId: c.id, numero: numeroDe(c.anioDeNumero, c.numero), fecha: c.fecha },
      ...{ cabezas: c.cabezas, guiaDeMovilizacion: c.guiaDeMovilizacion, fechaDeLaGuia: c.fechaDeLaGuia },
      tieneGuia: c.guiaDeMovilizacion !== null,
    }));
  }

  private async ventas({ sinGuia, ...filtro }: FiltroDeGuias): Promise<FilaDeGuiaDto[]> {
    const pedido = { ...filtro, estado: 'vigente' as const, limite: MAXIMO_POR_CLASE + 1 };
    const ventas = exigirListaCompleta(await this.dependencias.ventas.listar(pedido), MAXIMO_POR_CLASE, 'ventas');
    return ventas.map((v) => ({
      ...{ origen: 'venta' as const, referenciaId: v.id, numero: numeroDe(v.anioDeNumero, v.numero), fecha: v.fecha },
      ...{ cabezas: v.cabezas, guiaDeMovilizacion: v.guiaDeMovilizacion, fechaDeLaGuia: v.fechaDeLaGuia },
      tieneGuia: v.guiaDeMovilizacion !== null,
    }));
  }

  private async traslados({ sinGuia, ...filtro }: FiltroDeGuias): Promise<FilaDeGuiaDto[]> {
    const pedido = { ...filtro, estado: 'vigente' as const, limite: MAXIMO_POR_CLASE + 1 };
    const leidos = await this.dependencias.traslados.listar(pedido);
    return exigirListaCompleta(leidos, MAXIMO_POR_CLASE, 'traslados')
      .filter((t) => t.clase === 'entre_fincas')
      .map((t) => ({
        ...{
          origen: 'traslado' as const,
          referenciaId: t.id,
          numero: numeroDe(t.anioDeNumero, t.numero),
          fecha: t.fecha,
        },
        ...{ cabezas: t.cabezas, guiaDeMovilizacion: t.guiaDeMovilizacion, fechaDeLaGuia: t.fechaDeLaGuia },
        tieneGuia: t.guiaDeMovilizacion !== null,
      }));
  }
}
