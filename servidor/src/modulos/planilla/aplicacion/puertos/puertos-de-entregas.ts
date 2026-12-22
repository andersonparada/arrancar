import type { ConstanciaDeEntrega } from '../../dominio/pagos/datos-de-pago.js';
import type { EntregaDeAnticipo } from '../../dominio/entregas/datos-de-entrega.js';

/** Dónde cae la entrega: la empresa y el alcance de su descuento. */
export interface UbicacionDeEntrega {
  empresaId: string;
  localidadId: string;
  grupoDePagoId: string;
}

/** Quién entregó, cuándo y con qué constancia. */
export interface MarcaDeEntrega {
  entregadoEn: Date;
  entregadoPor: string;
  constancia: ConstanciaDeEntrega;
}

/** Las entregas de anticipos en efectivo; no se borran: se quitan. La seguridad por alcance la pone la base. */
export interface RepositorioDeEntregas {
  agregar(entrega: EntregaDeAnticipo, ubicacion: UbicacionDeEntrega): Promise<void>;
  vigenteDe(descuentoId: string): Promise<EntregaDeAnticipo | null>;
  /** Las vigentes del retiro, de la más antigua a la más nueva. */
  delRetiro(retiroId: string): Promise<EntregaDeAnticipo[]>;
  quitar(entregaId: string): Promise<void>;
  marcar(entregaId: string, marca: MarcaDeEntrega): Promise<void>;
}
