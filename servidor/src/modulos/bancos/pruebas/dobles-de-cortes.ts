import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { CorteDeTarjetaDto } from '../aplicacion/dto/corte-de-tarjeta.dto.js';
import type { CortesDeTarjeta } from '../aplicacion/puertos/cortes-de-tarjeta.js';
import { finDelMesDe, inicioDelMesDe, type Periodo } from '../dominio/conciliacion.js';
import type { CorteDeTarjeta } from '../dominio/corte-de-tarjeta.js';
import type { ConciliacionesEnMemoria } from './dobles-de-conciliaciones.js';

/** Los cortes de tarjeta en memoria; su conciliación se busca en las conciliaciones en memoria. */
export class CortesEnMemoria implements CortesDeTarjeta {
  readonly registros = new Map<string, CorteDeTarjeta>();

  constructor(private readonly conciliaciones?: ConciliacionesEnMemoria) {}

  async buscar(id: string): Promise<CorteDeTarjeta | null> {
    return this.registros.get(id) ?? null;
  }

  async bloquear(id: string): Promise<CorteDeTarjeta | null> {
    return this.buscar(id);
  }

  async agregar(corte: CorteDeTarjeta): Promise<void> {
    this.registros.set(corte.id.valor, corte);
  }

  async guardar(corte: CorteDeTarjeta): Promise<void> {
    this.registros.set(corte.id.valor, corte);
  }

  async eliminar(id: string): Promise<void> {
    this.registros.delete(id);
  }

  async listar(cuentaBancariaId: string): Promise<CorteDeTarjetaDto[]> {
    const dtos = await Promise.all(
      [...this.registros.values()]
        .filter((c) => c.instantanea().cuentaBancariaId === cuentaBancariaId)
        .map((c) => this.aDto(c)),
    );
    return dtos.sort((a, b) => b.fechaDeCorte.localeCompare(a.fechaDeCorte));
  }

  async obtener(corteId: string): Promise<CorteDeTarjetaDto> {
    const corte = this.registros.get(corteId);
    if (!corte) throw new RecursoNoEncontrado('El corte');
    return this.aDto(corte);
  }

  async hayDelMes(cuentaBancariaId: string, periodo: Periodo, excluirId?: string): Promise<boolean> {
    return [...this.registros.values()].some((corte) => {
      const { id, cuentaBancariaId: cuenta, fechaDeCorte } = corte.instantanea();
      return (
        cuenta === cuentaBancariaId &&
        id.valor !== excluirId &&
        fechaDeCorte >= inicioDelMesDe(periodo) &&
        fechaDeCorte <= finDelMesDe(periodo)
      );
    });
  }

  async conciliacionDe(corteId: string): Promise<string | null> {
    const conciliaciones = [...(this.conciliaciones?.registros.values() ?? [])];
    return conciliaciones.find((c) => c.instantanea().corteId === corteId)?.id.valor ?? null;
  }

  async siguienteDespuesDe(cuentaBancariaId: string, despuesDe: string | null): Promise<CorteDeTarjetaDto | null> {
    const dtos = await this.listar(cuentaBancariaId);
    const siguientes = dtos.filter((c) => despuesDe === null || c.fechaDeCorte > despuesDe);
    return siguientes.sort((a, b) => a.fechaDeCorte.localeCompare(b.fechaDeCorte))[0] ?? null;
  }

  private async aDto(corte: CorteDeTarjeta): Promise<CorteDeTarjetaDto> {
    const { id, cuentaBancariaId, fechaDeCorte, fechaLimiteDePago, saldoAlCorte } = corte.instantanea();
    const { pagoMinimo, pagoDeContado, observaciones } = corte.instantanea();
    const conciliacionId = await this.conciliacionDe(id.valor);
    return {
      ...{ id: id.valor, cuentaBancariaId, fechaDeCorte, fechaLimiteDePago, saldoAlCorte },
      ...{ pagoMinimo, pagoDeContado, observaciones, conciliacionId },
    };
  }
}
