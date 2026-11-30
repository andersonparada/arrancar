import { RecursoDuplicado, RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';

/** El cheque ya tiene una decisión vigente: para cambiarla primero se deshace. */
export class ChequeDeAperturaYaDecidido extends RecursoDuplicado {
  override readonly codigo = 'cheque_de_apertura_ya_decidido';

  constructor() {
    super('Este cheque de apertura anulado ya tiene una decisión: deshágala primero si quiere tomar otra.');
  }
}

/** Deshacer «reconocer» anula el cargo, y un cargo con movimientos no se anula. */
export class DeudaReconocidaConMovimientos extends RecursoEnUso {
  override readonly codigo = 'deuda_reconocida_con_movimientos';

  constructor(etiqueta: string) {
    super(`La deuda ${etiqueta} ya tiene notas aplicadas o ajustes: anúlelos primero y después deshaga la decisión.`);
  }
}
