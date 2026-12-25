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

/** Quién deshizo una entrega, cuándo y por qué. */
export interface EntregaDeshecha {
  deshechaEn: Date;
  deshechaPor: string;
  motivoDeDeshacer: string;
}

/** Las entregas de anticipos en efectivo; no se borran: se quitan. La seguridad por alcance la pone la base. */
export interface RepositorioDeEntregas {
  agregar(entrega: EntregaDeAnticipo, ubicacion: UbicacionDeEntrega): Promise<void>;
  vigenteDe(descuentoId: string): Promise<EntregaDeAnticipo | null>;
  /** Las vigentes del retiro, de la más antigua a la más nueva. */
  delRetiro(retiroId: string): Promise<EntregaDeAnticipo[]>;
  quitar(entregaId: string): Promise<void>;
  marcar(entregaId: string, marca: MarcaDeEntrega): Promise<void>;
  /** Le quita la vigencia a una entrega ya marcada y conserva quién la marcó. */
  deshacer(entregaId: string, deshecha: EntregaDeshecha): Promise<void>;
}
