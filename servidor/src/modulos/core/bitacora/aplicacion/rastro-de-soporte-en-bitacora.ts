import type {
  PeticionDeSoporte,
  RastroDeSoporte,
  ResultadoDeIntento,
} from '../../compartido/aplicacion/rastro-de-soporte.js';
import type { Bitacora } from './puertos/bitacora.js';

/** Las tres entradas que deja una petición de soporte en `core.bitacora_superacceso`. */
export class RastroDeSoporteEnBitacora implements RastroDeSoporte {
  constructor(private readonly dependencias: { bitacora: Bitacora }) {}

  intento(peticion: PeticionDeSoporte): Promise<string> {
    return this.anotar('escritura', peticion);
  }

  async resultado(peticion: PeticionDeSoporte, { intentoId, estado }: ResultadoDeIntento): Promise<void> {
    await this.anotar('escritura_resultado', peticion, { intento: intentoId, estado });
  }

  async rechazo(peticion: PeticionDeSoporte): Promise<void> {
    await this.anotar('escritura_rechazada', peticion);
  }

  private anotar(accion: string, peticion: PeticionDeSoporte, extra: Record<string, unknown> = {}): Promise<string> {
    const { usuarioId, empresaId, direccionIp, ...detalle } = peticion;
    return this.dependencias.bitacora.registrar({
      usuarioId,
      empresaId,
      direccionIp,
      accion,
      detalle: { ...detalle, ...extra },
    });
  }
}
