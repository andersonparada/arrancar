import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

const PERMISOS_QUE_FALTAN = {
  'inventarios.ajustes.aprobar':
    'Quien autoriza también aprueba el faltante y le falta el permiso «Aprobar o rechazar los ajustes de faltantes y sobrantes». Pida que autorice alguien que lo tenga.',
  'inventarios.salidas-especiales.crear':
    'Usted o quien autoriza necesita el permiso «Registrar salidas especiales de mercadería».',
} as const;

/** Al reclasificar la salida de una venta anulada, quien debe poder hacerlo no tiene el permiso de Inventarios. */
export class FaltaPermisoParaReclasificar extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_permiso_para_reclasificar';

  constructor(permiso: keyof typeof PERMISOS_QUE_FALTAN) {
    super(PERMISOS_QUE_FALTAN[permiso], { permiso });
  }
}

/** Esa salida ya se reemplazó con un documento distinto del que se pide. */
export class SalidaYaReclasificada extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_ya_reclasificada';

  constructor() {
    super('La mercadería de esta venta ya quedó clasificada en otro documento de Inventarios.');
  }
}

/** El archivo del acta no existe, es de otro dueño o ya se usó. */
export class SoporteNoValido extends DatoInvalido {
  readonly codigo = 'soporte_no_valido';

  constructor() {
    super('El archivo del soporte no sirve: súbalo de nuevo.');
  }
}

/** El archivo solo vale con el número del acta o de la denuncia. */
export class SoporteSinNumero extends DatoInvalido {
  readonly codigo = 'soporte_sin_numero';

  constructor() {
    super('Escriba el número del acta o de la denuncia que adjunta.');
  }
}
