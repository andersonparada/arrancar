import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import type { CoincidenciaAlPagar } from './datos-de-pago-de-retencion.js';

/** Los renglones pedidos no forman un solo pago, o falta un dato de la salida del dinero. */
export class PagoDeRetencionInvalido extends DatoInvalido {
  readonly codigo = 'pago_de_retencion_invalido';
}

const IMPEDIMENTOS = {
  orden_por_completar: 'Complete los datos de la orden antes de pagar lo que retuvo.',
  entrega_no_lo_dice:
    'El oficio no dice a quién entregar. Se sigue reteniendo, pero no se puede pagar. Pida al juzgado que lo aclare y ' +
    'anote su respuesta.',
  orden_por_error:
    'Esta orden se terminó, o se pidió terminar, por error de registro. Lo ya retenido no se entrega ni se devuelve ' +
    'todavía.',
  destino_no_deja_pagar: 'La resolución que rige no permite pagar este dinero.',
  retencion_sin_beneficiario: 'Esta retención no tiene a quién entregarse: se registró sin beneficiario.',
  ya_no_esta_en_disputa: 'No queda nada por pagar sin liberación en esta línea: revise la lista.',
} as const;

export type CodigoDeImpedimento = keyof typeof IMPEDIMENTOS;

/** Una línea elegida que no se puede pagar, sea quien sea. */
export class RetencionNoPagable extends ReglaDeNegocioInfringida {
  readonly codigo: CodigoDeImpedimento;

  constructor(codigo: CodigoDeImpedimento) {
    super(IMPEDIMENTOS[codigo]);
    this.codigo = codigo;
  }
}

const LIBERADO_QUE_NO_SALE = {
  paga_quien_libero: 'Usted autorizó esta liberación: el pago lo registra otra persona.',
  ya_no_esta_en_disputa: 'Ese dinero ya no está en disputa: páguelo como lo demás, sin liberación.',
  liberacion_ya_no_sirve:
    'Hoy no se puede entregar nada de lo liberado en esta línea: la liberación dejó de servir u otra orden que su ' +
    'resolución no nombra frena ese dinero. Quítela y pida otra.',
} as const;

/** Lo que se pidió pagar con liberación y ya no sale así. */
export class LiberadoNoPagable extends ReglaDeNegocioInfringida {
  readonly codigo: keyof typeof LIBERADO_QUE_NO_SALE;

  constructor(codigo: keyof typeof LIBERADO_QUE_NO_SALE) {
    super(LIBERADO_QUE_NO_SALE[codigo]);
    this.codigo = codigo;
  }
}

export const LIBERACION_FRENADA_EN_PARTE = {
  codigo: 'liberacion_frenada_en_parte',
  detalle:
    'Otra orden que su resolución no nombra frena parte de lo liberado. No se paga en parte: quítela y pida otra.',
} as const;

/** Lo que una orden sin nombrar recorta no se paga en parte: el resto quedaría autorizado y sin cómo pedirlo. */
export class LiberacionFrenadaEnParte extends ReglaDeNegocioInfringida {
  readonly codigo = LIBERACION_FRENADA_EN_PARTE.codigo;

  constructor(seLiberaHoy: number) {
    super(
      'Otra orden que la resolución de esta liberación no nombra frena ahora parte de ese dinero: con esa resolución ' +
        `hoy solo se pueden liberar Q${deCentavos(seLiberaHoy)}. No se paga en parte: quite la liberación y pida otra. ` +
        'Con una resolución que nombre también a esa orden se puede pedir lo demás.',
    );
  }
}

/** En un mismo pago no van una excepción y algo liberado (§43.16 B). */
export class ExcepcionAparte extends ReglaDeNegocioInfringida {
  readonly codigo = 'excepcion_aparte';

  constructor() {
    super(
      'Una parte de este pago necesita una excepción con motivo y la otra ya la autorizó otra persona. Páguelas por ' +
        'separado.',
    );
  }
}

const LO_QUE_HIZO: Readonly<Record<Exclude<CoincidenciaAlPagar, 'no_consta'>, string>> = {
  registro_la_orden: 'registró la orden',
  aprobo_la_planilla: 'aprobó la planilla',
  fijo_el_receptor: 'puso a quién se entrega',
  autorizo_el_cambio: 'autorizó el cambio de a quién se entrega',
  registro_el_destino: 'registró la resolución que dice qué hacer con el dinero',
};

function explicacion(coincidencias: readonly CoincidenciaAlPagar[], sinExcepcion: boolean): string {
  const hizo = coincidencias.flatMap((c) => (c === 'no_consta' ? [] : [LO_QUE_HIZO[c]]));
  const porque =
    hizo.length > 0
      ? `Usted ${hizo.join(', ')}: esta parte la paga otra persona.`
      : 'No consta quién registró la orden, aprobó la planilla o puso a quién se entrega, así que no se puede ' +
        'comprobar que paga otra persona.';
  return sinExcepcion ? `${porque} Como la empresa usa aprobaciones en Bancos, aquí no hay excepción.` : porque;
}

/** Quien paga ya intervino en ese dinero y no cabe la excepción (§43.16 B). */
export class PagaOtraPersona extends ReglaDeNegocioInfringida {
  readonly codigo = 'paga_otra_persona';

  constructor(coincidencias: readonly CoincidenciaAlPagar[], sinExcepcion = false) {
    super(explicacion(coincidencias, sinExcepcion));
  }
}

export class FaltaElMotivoDeLaExcepcion extends DatoInvalido {
  readonly codigo = 'falta_motivo_de_separacion';

  constructor() {
    super('Usted ya intervino en este dinero: para pagarlo escriba el motivo de la excepción.');
  }
}

/** Con `al_beneficiario`, quien edita terceros no debe poder cambiar el destino. */
export class NombreDelBeneficiarioCambiado extends ReglaDeNegocioInfringida {
  readonly codigo = 'nombre_del_beneficiario_cambiado';

  constructor() {
    super('El nombre del beneficiario cambió desde que se guardó en la orden: guarde de nuevo a quién se entrega.');
  }
}
