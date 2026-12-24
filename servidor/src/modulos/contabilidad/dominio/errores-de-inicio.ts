import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La contabilidad ya iniciada no puede seguir a la fecha nueva de inicio de la empresa. */
export class FechaDeInicioConContabilidadEmpezada extends ReglaDeNegocioInfringida {
  readonly codigo = 'fecha_de_inicio_con_contabilidad_empezada';

  constructor(
    mensaje: string,
    detalles: { inicioContable: string; caso: string; fechaDeInicio: string; conPartidas: boolean },
  ) {
    super(mensaje, detalles);
  }
}

/** Hay meses cerrados o definitivos desde que empieza la contabilidad: sus saldos incluyen la apertura. */
export class MesesCerradosDesdeLaApertura extends ReglaDeNegocioInfringida {
  readonly codigo = 'meses_cerrados_desde_la_apertura';

  constructor(mensaje: string, detalles: { ejercicio: number; mes: number; estado: string; cantidad: number }) {
    super(mensaje, detalles);
  }
}

/** La apertura lleva los saldos de toda la empresa: quien no ve todos los registros de un módulo la dejaría incompleta. */
export class AperturaSinAlcanceTotal extends ReglaDeNegocioInfringida {
  readonly codigo = 'apertura_sin_alcance_total';

  constructor(mensajes: readonly string[]) {
    super(mensajes.join(' '));
  }
}

/** Hay anulaciones resueltas a mano que la apertura nueva puede repetir: quien arma dice por qué sigue. */
export class MotivoParaArmarRequerido extends ReglaDeNegocioInfringida {
  readonly codigo = 'motivo_para_armar_requerido';

  constructor(aviso: string) {
    super(`Escriba un motivo para armar la apertura. ${aviso}`);
  }
}
