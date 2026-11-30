import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeCuota } from '../../../dominio/cuota-de-renta.js';
import type { LadoDeContrato } from '../../../dominio/datos-de-contrato.js';
import { totalesDeRenta } from '../../../dominio/totales-de-renta.js';
import { PeriodoDeReporteInvertido } from '../../../dominio/errores-de-reportes.js';
import type { CuotaDeLaListaDto } from '../../dto/cuota.dto.js';
import type { FilaDeRentaDeReporteDto, ReporteDeCalendarioDeRentasDto } from '../../dto/reportes.dto.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeCalendarioDeRentas {
  /** Vencimiento desde este día, incluido. */
  desde?: string;
  /** Vencimiento hasta este día, incluido. */
  hasta?: string;
  lado?: LadoDeContrato;
  estado?: EstadoDeCuota;
  localidadId?: string;
}

const aFila = (cuota: CuotaDeLaListaDto): FilaDeRentaDeReporteDto => ({
  cuotaId: cuota.id,
  contratoNumero: cuota.contratoNumero,
  contratoAnio: cuota.contratoAnio,
  contraparte: cuota.contraparte,
  lado: cuota.lado,
  localidadNombre: cuota.localidadNombre,
  numero: cuota.numero,
  vencimiento: cuota.vencimiento,
  estado: cuota.estado,
  monto: cuota.monto,
  moneda: cuota.moneda,
  cantidad: cuota.cantidad,
  unidadDeEspecie: cuota.unidadDeEspecie,
  producto: cuota.producto,
  porcentajeDeCosecha: cuota.porcentajeDeCosecha,
  referencia: cuota.referencia,
});

export class ReporteDeCalendarioDeRentas {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * Las cuotas de renta por vencimiento con su estado, y sus totales por moneda y por especie (producto y unidad).
   * @throws PeriodoDeReporteInvertido si `desde` es posterior a `hasta`.
   */
  ejecutar(operador: Operador, filtro: FiltroDeCalendarioDeRentas): Promise<ReporteDeCalendarioDeRentasDto> {
    const { unidadDeTrabajo, consultasDeCuotas, lecturasDeParcelas } = this.dependencias;
    const { desde, hasta, ...filtros } = filtro;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (desde && hasta && desde > hasta) throw new PeriodoDeReporteInvertido();
      const cuotas = (
        await consultasDeCuotas.listar({ ...filtros, venceAntesDe: hasta, sinContratosAnulados: true })
      ).filter((cuota) => desde === undefined || cuota.vencimiento >= desde);
      return {
        soloLocalidadesAsignadas: await lecturasDeParcelas.alcanceLimitado(),
        desde: desde ?? null,
        hasta: hasta ?? null,
        filas: cuotas.map(aFila),
        totales: totalesDeRenta(cuotas),
      };
    });
  }
}
