import type { CambioDeCondiciones, CondicionesDeCredito } from '../../dominio/condiciones-de-credito.js';

/** Las condiciones de crédito que la empresa activa le da a sus clientes (`condiciones_de_credito`). */
export interface CondicionesDeClientes {
  /** Lo guardado, o `SIN_CONDICIONES` si la empresa nunca le fijó nada al cliente. */
  de(clienteId: string): Promise<CondicionesDeCredito>;
  /** Si el cliente existe en la cuenta (los clientes son de la cuenta, no de la empresa). */
  existeElCliente(clienteId: string): Promise<boolean>;
  /** Crea la fila la primera vez y después cambia solo lo que trae el cambio; nunca se borra. */
  guardar(clienteId: string, cambio: CambioDeCondiciones): Promise<void>;
}
