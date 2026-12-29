import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { SolicitudResuelta } from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';

export interface PoliticaDeEnvio {
  segundosDeEspera(operador: Operador): Promise<number>;
  /** El último se repite. */
  minutosEntreIntentos(operador: Operador): Promise<readonly number[]>;
  minutosAntesDeReenviar(operador: Operador): Promise<number>;
}

export interface AvisoAlDueno {
  avisar(operador: Operador, resuelta: SolicitudResuelta): Promise<void>;
}

export interface PdfDeFactura {
  /** Revisa el PDF que dio el certificador, lo archiva y lo liga a la solicitud; lanza si no se acepta. */
  guardar(operador: Operador, pdf: { contenido: Uint8Array; recurso: string; solicitudId: string }): Promise<void>;
}
