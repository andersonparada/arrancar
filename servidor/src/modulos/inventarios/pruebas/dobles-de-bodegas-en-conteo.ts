import type { BodegasEnConteo } from '../aplicacion/puertos/entorno-del-kardex.js';
import { BodegaEnConteo } from '../dominio/errores-de-conteo.js';
import type { ConteosEnMemoria } from './dobles-de-conteos.js';

/** Una bodega está bloqueada mientras tenga un conteo en curso que la bloquea: lo mismo que responde la base. */
export class BodegasEnLosConteos implements BodegasEnConteo {
  constructor(private readonly conteos: ConteosEnMemoria) {}

  async exigirLibre(bodegaId: string): Promise<void> {
    const bloqueada = [...this.conteos.guardados.values()].some(
      ({ conteo }) => conteo.bodegaId === bodegaId && conteo.estado === 'en_curso' && conteo.bloqueaLaBodega,
    );
    if (bloqueada) throw new BodegaEnConteo();
  }
}
