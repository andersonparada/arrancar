import { DemasiadosIntentosDeInicioDeSesion } from './errores-de-inicio-de-sesion.js';
import type { LimiteDeIntentos } from './puertos/limite-de-intentos.js';

export interface IntentoDeInicio {
  /** El nombre escrito, ya en minúsculas, exista o no. */
  nombre: string;
  usuarioConocido: string | null;
  direccionIp: string | null;
}

/**
 * Cuenta los fallos por nombre de usuario y no solo por dirección IP (CWE-307). Para que un extraño no deje fuera al
 * dueño de la cuenta, la dirección desde la que ese usuario ya entró lleva su propia cuenta: los fallos de otras no la
 * frenan. Todo vive en memoria.
 */
export class FrenoDeInicioDeSesion {
  private readonly origenesConocidos = new Set<string>();

  constructor(private readonly limite: LimiteDeIntentos) {}

  /**
   * Anota el intento como fallo antes de verificar la contraseña.
   * @returns lo que hay que llamar si la contraseña resultó buena.
   */
  async reservar(intento: IntentoDeInicio): Promise<() => Promise<void>> {
    const origen = `${intento.nombre}|${intento.direccionIp ?? ''}`;
    const clave = this.origenesConocidos.has(origen) ? `origen|${origen}` : `usuario|${intento.nombre}`;
    const espera = await this.limite.reservar(clave);
    if (espera !== null) throw new DemasiadosIntentosDeInicioDeSesion(espera, intento.usuarioConocido);
    return async () => {
      this.origenesConocidos.add(origen);
      await this.limite.limpiar(clave);
    };
  }
}
