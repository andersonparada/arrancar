import type { EntregaDeAnticipo } from '../../dominio/entregas/datos-de-entrega.js';

/** Dónde cae la entrega: la empresa y el alcance de su descuento. */
export interface UbicacionDeEntrega {
  empresaId: string;
  localidadId: string;
  grupoDePagoId: string;
}

/** Las entregas de anticipos en efectivo; no se borran. */
export interface RepositorioDeEntregas {
  agregar(entrega: EntregaDeAnticipo, ubicacion: UbicacionDeEntrega): Promise<void>;
}
