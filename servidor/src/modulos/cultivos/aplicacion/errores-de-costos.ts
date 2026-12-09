import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';

/** Quien pide ver el dinero de los ciclos no tiene `cultivos.costos.ver`. */
export class SinPermisoDeCostos extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_de_costos';

  constructor() {
    super('No tiene permiso para ver los costos de los ciclos.');
  }
}

/** Quien asigna costos no puede ver el Libro de compras o Bancos, de donde sale lo que asigna (S-2). */
export class SinPermisoDelOrigen extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_del_origen';

  constructor(modulo: string) {
    super(`Para asignar desde ${modulo} necesita también poder ver ${modulo}.`);
  }
}
