import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class FaltaDeDondeSalio extends DatoInvalido {
  readonly codigo = 'falta_de_donde_salio';
  constructor() {
    super('Diga de dónde salió el efectivo: del dinero guardado o de la caja de un turno.', {
      campo: 'origenDelEfectivo',
    });
  }
}

export class FaltaConfirmarLaSalidaAMano extends DatoInvalido {
  readonly codigo = 'falta_confirmar_la_salida_a_mano';
  constructor() {
    super('¿Ya anuló la salida que anotó a mano? Anúlela en Dinero guardado y corrija el pago.', {
      campo: 'salidaAManoAnulada',
    });
  }
}

/** Cómo se estaba anotando: decide qué se le propone a quien no le alcanzó. */
export type ComoSeAnota = 'registrar' | 'cambiar';

/** No dice cuánto hay. El dueño de una sociedad es un socio. */
export class NoAlcanzaElDineroGuardado extends ReglaDeNegocioInfringida {
  readonly codigo = 'efectivo_guardado_insuficiente';
  constructor(como: ComoSeAnota, tipoDePersona: 'individual' | 'juridica' | null) {
    const dueno = tipoDePersona === 'juridica' ? 'Un socio, con su dinero' : 'El dueño, con su dinero';
    const anotar = 'Si falta anotar una venta o un cobro, anótelo primero.';
    super(
      como === 'cambiar'
        ? `No hay tanto efectivo guardado en esa fecha. La factura sigue como estaba. ${anotar}`
        : `No hay tanto efectivo guardado en esa fecha. No se guardó nada. ${anotar} Si lo pagó el dueño, elija «${dueno}». Si no está seguro, elija «No sé todavía».`,
    );
  }
}

export class SinPermisoDeSacarElGuardado extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_permiso_de_sacar_el_guardado';
  constructor(sentido: 'pago' | 'devolucion') {
    super(
      sentido === 'pago'
        ? 'No tiene permiso para sacar dinero guardado. Elija «No sé todavía» y lo aclara quien sí puede.'
        : 'Pida que lo anote quien lleva el dinero guardado.',
    );
  }
}

export class DineroGuardadoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'dinero_guardado_no_disponible';
  constructor() {
    super('Este pago salió del dinero guardado de las ventas, que hoy no está disponible. Actívelo para cambiarlo.');
  }
}

export class DevolucionYaEnUnSobrante extends ReglaDeNegocioInfringida {
  readonly codigo = 'dinero_ya_anotado_como_sobrante';
  constructor() {
    super('Ese dinero ya se anotó como sobrante. Anule antes ese ajuste.');
  }
}

export class DevolucionYaGastada extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_ya_gastada';
  constructor() {
    super('No se puede quitar la devolución: ese dinero ya salió del dinero guardado.');
  }
}

export class MesDeHoyCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_de_salida_cerrado';
  constructor() {
    super('El mes de hoy ya se cerró: pida que lo reabran.');
  }
}
