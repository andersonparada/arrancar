import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';

/** Quien pide ver el dinero de los ciclos no tiene `cultivos.costos.ver`. */
export class SinPermisoDeCostos extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_de_costos';

  constructor() {
    super('No tiene permiso para ver los costos de los ciclos.');
  }
}

/** Quien divide con copia del presupuesto no puede editar ciclos, que es lo que exige llevar el presupuesto. */
export class SinPermisoParaCopiarPresupuesto extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_para_copiar_presupuesto';

  constructor() {
    super('Para copiar el presupuesto al dividir necesita también permiso para editar ciclos. Divida sin copiarlo.');
  }
}

/** Quien asigna costos no puede ver el Libro de compras o Bancos, de donde sale lo que asigna (S-2). */
export class SinPermisoDelOrigen extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_del_origen';

  constructor(modulo: string) {
    super(`Para asignar desde ${modulo} necesita también poder ver ${modulo}.`);
  }
}

/** Quien carga saldos iniciales no tiene `cultivos.ciclos.cargar-saldo-inicial`: crea costo contable sin documento (S-3). */
export class SinPermisoParaCargarSaldoInicial extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_para_cargar_saldo_inicial';

  constructor() {
    super('Cargar el costo acumulado de un ciclo al corte pide el permiso de cargar saldos iniciales.');
  }
}

/** Poner la unidad a una labor que ya existe es editarla. */
export class SinPermisoParaPonerUnidad extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_para_poner_unidad';

  constructor() {
    super('Para ponerle unidad a una labor que ya existe necesita permiso para editar tipos de labor.');
  }
}
