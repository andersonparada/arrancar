import { RepositorioDeCobrosDrizzle } from './repositorio-de-cobros.drizzle.js';

/** Los cobros de los casos de uso que entregan recibo: dejan en él su reserva de intereses. */
export class RepositorioDeCobrosConReserva extends RepositorioDeCobrosDrizzle {
  constructor(private readonly reservas: { fijar(cobroId: string): Promise<void> }) {
    super();
  }

  override fijarReserva(cobroId: string): Promise<void> {
    return this.reservas.fijar(cobroId);
  }
}
