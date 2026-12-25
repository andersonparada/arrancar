import type { ReciboPendiente } from '../../servicios/tipos-de-depositos';
import { alternarRecibo, marcarOQuitarTodos, type EdicionDeDeposito } from './edicion-de-deposito';

/** Marcar y quitar recibos en la ventana del depósito y en la de su corrección. */
export function marcasDe(recibos: { value: ReciboPendiente[] }, edicion: { value: EdicionDeDeposito }) {
  const marcados = (nuevos: string[]): void => void (edicion.value.cobroIds = nuevos);
  return {
    alternar: (cobroId: string) => marcados(alternarRecibo(edicion.value.cobroIds, cobroId)),
    marcarTodos: () => marcados(marcarOQuitarTodos(edicion.value.cobroIds, recibos.value)),
  };
}
