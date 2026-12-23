import type { CambioDeControlDto } from '../dto/cambio-de-control.dto.js';

/** El rastro de los controles de aprobación, que el núcleo deja en la auditoría al cambiarlos. */
export interface ConsultasDeCambiosDeControles {
  /** El último cambio de cada variable de aprobación de la empresa, del más reciente al más antiguo. */
  ultimosDeAprobacion(empresaId: string): Promise<CambioDeControlDto[]>;
}
