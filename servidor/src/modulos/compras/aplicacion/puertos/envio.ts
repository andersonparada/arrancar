import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CorreosRegistrados } from '../../dominio/destinatarios.js';
import type { EmpresaDelPapel, NumeroDeWhatsApp, PapelDeOrden } from '../dto/papel.dto.js';

export interface DatosDelEnvio {
  empresa(operador: Operador): Promise<EmpresaDelPapel>;
  whatsappDe(proveedorId: string): Promise<NumeroDeWhatsApp[]>;
  correosDe(operador: Operador, proveedorId: string): Promise<CorreosRegistrados>;
  correoConfigurado(): Promise<boolean>;
}

export interface GeneradorDePdfDeOrden {
  generar(papel: PapelDeOrden): Promise<Buffer>;
}
