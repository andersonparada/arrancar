import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  mensajeDeSaldosFueraDeLaApertura,
  seArmoSinInventarios,
} from '../../../dominio/hechos/saldos-de-bodega-en-la-apertura.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import type { HechosSinPartidaDto } from '../../dto/reporte.dto.js';
import type { FiltroDeHechosSinPartida, SaldosPorApartar } from '../../puertos/puertos-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

/**
 * Los saldos de bodega anteriores al inicio que no se listan como casos: antes de armar la apertura porque la esperan, y
 * después de armarla sin Inventarios porque ya los dice el aviso del faltante. Uno con error o de fecha posterior sí sale.
 */
function porApartar(inicio: InicioContable | null, fueraDeLaApertura: number): SaldosPorApartar | null {
  if (inicio?.tieneLaAperturaArmada && !fueraDeLaApertura) return null;
  return { antesDe: inicio?.fecha ?? null };
}

/**
 * «Hechos sin partida»: los hechos con error o pendientes y los eventos contables del registro que aún no llegaron a
 * hecho. Es lo que el reproceso debe resolver antes de cerrar un mes (`reportes.ver`).
 */
export class VerHechosSinPartida {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeReportes,
      'unidadDeTrabajo' | 'hechosSinPartida' | 'nombresDeEventos' | 'inicios' | 'cargaInicial'
    >,
  ) {}

  async ejecutar(operador: Operador, filtro: FiltroDeHechosSinPartida): Promise<HechosSinPartidaDto> {
    if (filtro.desde && filtro.hasta) exigirRangoValido(filtro.desde, filtro.hasta);
    const { unidadDeTrabajo, hechosSinPartida, nombresDeEventos, inicios, cargaInicial } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener('compartido');
      const fuera = filtro.codigo ? 0 : await this.fueraDeLaApertura(inicio);
      const lista = await hechosSinPartida.listar(filtro, nombresDeEventos, porApartar(inicio, fuera));
      // Con la apertura armada nada espera: lo apartado es lo que ya dice el aviso del faltante.
      const esperanLaApertura = inicio?.tieneLaAperturaArmada ? 0 : lista.esperanLaApertura;
      return {
        ...lista,
        esperanLaApertura,
        cargaCerrada: esperanLaApertura > 0 && (await cargaInicial.obtener(operador)).cerrada,
        saldosFueraDeLaApertura: fuera,
        avisoDeSaldosFuera: fuera ? mensajeDeSaldosFueraDeLaApertura(fuera) : null,
      };
    });
  }

  private async fueraDeLaApertura(inicio: InicioContable | null): Promise<number> {
    if (!inicio || !seArmoSinInventarios(inicio)) return 0;
    return this.dependencias.hechosSinPartida.saldosDeBodegaAntesDe(inicio.fecha);
  }
}
