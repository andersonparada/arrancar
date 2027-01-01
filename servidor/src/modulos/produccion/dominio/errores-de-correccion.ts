import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class CorreccionMalEscrita extends DatoInvalido {
  readonly codigo = 'correccion_mal_escrita';
}

export class LoteNoSePuedeCorregir extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_no_se_puede_corregir';
}

export class CorreccionNoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'correccion_no_pendiente';

  constructor() {
    super('Esta corrección ya no está pendiente.');
  }
}

export class YaHayCorreccionPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'ya_hay_correccion_pendiente';

  constructor(numero: number) {
    super(`Este lote ya tiene pendiente la corrección n.º ${numero}. Resuélvala o retírela primero.`);
  }
}

export class FaltaConfirmarAviso extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_confirmar_aviso';

  constructor(texto: string) {
    super(`Confirme este aviso antes de aprobar: ${texto}`);
  }
}

export class FaltaLaBoleta extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_la_boleta';

  constructor() {
    super('La empresa pide la foto de la boleta para corregir un peso. Quien pidió la corrección debe adjuntarla.');
  }
}

export class LoPropioSoloElDueno extends ReglaDeNegocioInfringida {
  readonly codigo = 'aprobar_lo_propio';

  constructor() {
    super('La pidió usted o usted anotó el lote: la debe aprobar otra persona o el dueño de la empresa.');
  }
}

export class FaltaMotivoParaAprobarLoPropio extends DatoInvalido {
  readonly codigo = 'motivo_para_aprobar_lo_propio';

  constructor() {
    super('Escriba por qué la aprueba sin otra persona.');
  }
}
