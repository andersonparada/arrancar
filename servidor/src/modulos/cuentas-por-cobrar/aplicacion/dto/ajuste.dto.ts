import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { AjusteDeSaldo } from '../../dominio/ajuste-de-saldo.js';

/** El ajuste como viaja en la API y en la auditoría. */
export interface AjusteDto {
  id: string;
  clienteId: string;
  documentoId: string;
  monto: string;
  fecha: string;
  causa: string;
  motivo: string;
  cobroId: string | null;
  estado: string;
}

export const ajusteDto = ({ montoCentavos, ...ajuste }: AjusteDeSaldo): AjusteDto => ({
  ...ajuste,
  monto: deCentavos(montoCentavos),
});
