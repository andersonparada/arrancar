import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La operación toca una fecha ya cerrada: para corregirla hay que reabrir Ganadería. */
export class PeriodoCerradoEnGanaderia extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_cerrado_en_ganaderia';
}

/** La fecha de cierre pedida no sirve: no es posterior (cerrar) o anterior (reabrir) a la vigente, o es futura. */
export class FechaDeCierreInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_cierre_invalida';
}

/** El motivo de reabrir lleva de 10 a 300 caracteres. */
export class MotivoDeReaperturaInvalido extends DatoInvalido {
  readonly codigo = 'motivo_de_reapertura_invalido';
}
