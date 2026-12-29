import type { Cobro } from '../../dominio/cobros/cobro.js';
import type { NuevaAplicacionDeCobro } from '../../aplicacion/puertos/puertos-de-cobros.js';
import { RepositorioDeCobrosDrizzle } from './repositorio-de-cobros.drizzle.js';

/**
 * Los cobros de los casos de uso que entregan recibo: al aplicarlos a los cargos se fija su reserva de intereses, en la misma
 * transacción y por cualquier camino. Sobre un cobro anterior no cambia nada: la base no lo deja.
 */
export class RepositorioDeCobrosConReserva extends RepositorioDeCobrosDrizzle {
  constructor(private readonly reservas: { fijar(cobroId: string): Promise<void> }) {
    super();
  }

  override async agregarAplicaciones(
    cobro: Pick<Cobro, 'id' | 'clienteId'>,
    lineas: readonly NuevaAplicacionDeCobro[],
  ): Promise<void> {
    await super.agregarAplicaciones(cobro, lineas);
    await this.reservas.fijar(cobro.id);
  }
}
