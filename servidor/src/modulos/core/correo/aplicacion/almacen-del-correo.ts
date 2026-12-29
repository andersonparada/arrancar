import type { AlmacenDeSecretos, ResultadoDelRecifrado } from '../../secretos/aplicacion/almacen-de-secretos.js';
import type { CifradorDeSecretos } from '../../secretos/aplicacion/puertos/cifrador-de-secretos.js';
import type { ServidorDeCorreoRepositorio } from './puertos/servidor-de-correo-repositorio.js';
import { recifrarSiHaceFalta } from './recifrar-secreto.js';

/** La contraseña del servidor de correo, para el recifrado general al rotar la llave. */
export class AlmacenDelCorreo implements AlmacenDeSecretos {
  readonly nombre = 'correo.contrasena';

  constructor(private readonly repositorio: ServidorDeCorreoRepositorio) {}

  async recifrar(cifrador: CifradorDeSecretos): Promise<ResultadoDelRecifrado> {
    const secreto = (await this.repositorio.obtener())?.contrasena;
    if (!secreto || cifrador.esVigente(secreto)) return { recifrados: 0, faltan: 0 };
    try {
      const nuevo = await recifrarSiHaceFalta({ repositorio: this.repositorio, cifrador }, secreto);
      return cifrador.esVigente(nuevo) ? { recifrados: 1, faltan: 0 } : { recifrados: 0, faltan: 1 };
    } catch {
      return { recifrados: 0, faltan: 1 };
    }
  }
}
