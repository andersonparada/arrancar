import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';

/** Quien pide ver el dinero de los ciclos no tiene `cultivos.costos.ver`. */
export class SinPermisoDeCostos extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_de_costos';

  constructor() {
    super('No tiene permiso para ver los costos de los ciclos.');
  }
}
