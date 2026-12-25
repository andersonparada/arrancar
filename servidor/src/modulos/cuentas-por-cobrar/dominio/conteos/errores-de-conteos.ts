import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import { fechaEscrita } from './fecha-escrita.js';

export class AjusteDeConteoInvalido extends DatoInvalido {
  readonly codigo = 'ajuste_de_conteo_invalido';

  constructor(campo: string, mensaje: string) {
    super(mensaje, { campo });
  }
}

export class ConteoConClaveReutilizada extends ReglaDeNegocioInfringida {
  readonly codigo = 'clave_de_idempotencia_reutilizada';

  constructor() {
    super('Ese conteo ya se envió con otros datos. Revise la lista antes de registrarlo de nuevo.');
  }
}

export class ConteoSinDiferencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_sin_diferencia';

  constructor() {
    super('El conteo cuadró: no hay nada que ajustar.');
  }
}

export class ConteoNoEsElUltimo extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_no_es_el_ultimo';

  constructor() {
    super('Después de este conteo se contó otra vez. Solo se ajusta el último conteo.');
  }
}

export class ConteoYaAjustado extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_ya_ajustado';

  constructor() {
    super('Ese conteo ya se ajustó. Si hay que corregirlo, anule el ajuste y cuente de nuevo.');
  }
}

export class MovimientosDespuesDelConteo extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimientos_despues_del_conteo';

  constructor() {
    super('Después de este conteo se anotaron movimientos. Cuente de nuevo.');
  }
}

export class MesDelConteoCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_del_conteo_cerrado';

  constructor() {
    super('El mes de ese conteo ya se cerró. Cuente de nuevo y ajuste el conteo de hoy.');
  }
}

export class QuienContoNoAjusta extends ReglaDeNegocioInfringida {
  readonly codigo = 'quien_conto_no_ajusta';

  constructor() {
    super('Quien registró el conteo no lo ajusta: debe hacerlo otra persona con permiso.');
  }
}

export class SaldoInicialNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_no_disponible';

  constructor() {
    super('El saldo inicial solo se anota una vez, con el primer conteo. Elija otra explicación.');
  }
}

export class SobranteConEsperadoNegativo extends ReglaDeNegocioInfringida {
  readonly codigo = 'sobrante_con_esperado_negativo';

  constructor() {
    super(
      'Salió más dinero del que había anotado: esa parte solo puede ser dinero del dueño. Si es una venta o un cobro sin anotar, anótelo y cuente de nuevo.',
    );
  }
}

export class AjusteYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_de_conteo_ya_anulado';

  constructor() {
    super('Ese ajuste ya está anulado.');
  }
}

export class DineroDelAjusteYaSalio extends ReglaDeNegocioInfringida {
  readonly codigo = 'dinero_del_ajuste_ya_salio';

  constructor() {
    super('Ese dinero ya salió de lo guardado: el ajuste no se puede anular.');
  }
}

export class MesDeAnulacionDelAjusteCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_de_anulacion_cerrado';

  constructor() {
    super('El mes de hoy ya está cerrado: el ajuste no se puede anular.');
  }
}

export class DineroYaAnotadoComoSobrante extends ReglaDeNegocioInfringida {
  readonly codigo = 'dinero_ya_anotado_como_sobrante';

  constructor() {
    super('Ese dinero ya se anotó como sobrante. Anule antes ese ajuste, anote la venta o el cobro y cuente de nuevo.');
  }
}

export class DepositoAntesDeUnFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'deposito_antes_de_un_faltante';

  constructor(fechaDelFaltante: string) {
    super(
      `Hay un faltante ajustado el ${fechaEscrita(fechaDelFaltante)}, posterior a ese depósito. Anule antes ese ajuste, anote o corrija el depósito y cuente de nuevo.`,
    );
  }
}
