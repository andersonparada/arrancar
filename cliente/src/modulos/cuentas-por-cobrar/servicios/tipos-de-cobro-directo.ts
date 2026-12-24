import type { MedioDeCobro } from './tipos-de-cobros';

/** El cobro directo que otra persona va a autorizar; el servidor calcula la huella y el monto. */
export interface CobroDirectoPorAutorizar {
  clienteId: string;
  monto: string;
  medio: MedioDeCobro;
  fecha?: string | undefined;
  referencia?: string | undefined;
  bancoDelCheque?: string | undefined;
  documentos: { cargoId: string; monto: string }[];
}
