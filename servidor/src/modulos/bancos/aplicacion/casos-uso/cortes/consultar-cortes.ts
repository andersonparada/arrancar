import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CorteDeTarjetaDto } from '../../dto/corte-de-tarjeta.dto.js';
import { exigirTarjeta, type DependenciasDeCortes } from './dependencias-de-cortes.js';

/** Los cortes de una tarjeta, del más reciente al más antiguo. */
export class ListarCortes {
  constructor(private readonly dependencias: DependenciasDeCortes) {}

  /** @throws CuentaNoEsTarjeta si la cuenta no es una tarjeta de crédito. */
  ejecutar(operador: Operador, cuentaBancariaId: string): Promise<CorteDeTarjetaDto[]> {
    const { unidadDeTrabajo, cortes, consultasMovimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirTarjeta(consultasMovimientos, cuentaBancariaId);
      return cortes.listar(cuentaBancariaId);
    });
  }
}

/** Un corte con su conciliación, si ya la tiene. */
export class ObtenerCorte {
  constructor(private readonly dependencias: DependenciasDeCortes) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, corteId: string): Promise<CorteDeTarjetaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.cortes.obtener(corteId));
  }
}
