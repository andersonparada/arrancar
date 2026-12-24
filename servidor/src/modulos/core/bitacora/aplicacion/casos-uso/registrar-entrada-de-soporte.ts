import type { Bitacora } from '../puertos/bitacora.js';

export interface EntradaDeSoporte {
  usuarioId: string;
  empresaId: string;
  direccionIp: string | null;
}

/** Deja constancia de que soporte entró a una empresa, sea o no miembro de ella (SOP-1b). */
export class RegistrarEntradaDeSoporte {
  constructor(private readonly dependencias: { bitacora: Bitacora }) {}

  async ejecutar(entrada: EntradaDeSoporte): Promise<void> {
    await this.dependencias.bitacora.registrar({ ...entrada, accion: 'entrada_empresa' });
  }
}
