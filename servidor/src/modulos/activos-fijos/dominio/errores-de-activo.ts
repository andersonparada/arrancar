import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { fechaEnTexto } from './fecha-en-texto.js';

/** Un dato del activo no cumple sus reglas. */
export class ActivoInvalido extends DatoInvalido {
  readonly codigo = 'activo_invalido';
}

/** Los valores de matrícula y catastro solo existen en los edificios. */
export class ValorFiscalSoloEnEdificios extends DatoInvalido {
  readonly codigo = 'valor_fiscal_solo_en_edificios';

  constructor() {
    super('La matrícula y el catastro solo se escriben en los edificios.');
  }
}

/** Marcar un activo como ocioso exige decir por qué (NIIF para las Pymes 17.20; V-4 del dictamen). */
export class MotivoDeOcioRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_ocio_requerido';

  constructor() {
    super('Escriba el motivo por el que el activo está ocioso.');
  }
}

/** Un componente no puede tener sus propios componentes: el diseño admite un solo nivel. */
export class ComponenteDeUnComponente extends DatoInvalido {
  readonly codigo = 'componente_de_un_componente';

  constructor() {
    super('Un componente no puede tener componentes: elija como padre el activo principal.');
  }
}

/** El departamento es de una localidad distinta a la elegida. */
export class DepartamentoDeOtraLocalidad extends DatoInvalido {
  readonly codigo = 'departamento_de_otra_localidad';

  constructor() {
    super('Ese departamento pertenece a otra localidad. Elija uno de la localidad o de toda la empresa.');
  }
}

/** La fecha de adquisición es anterior a la fecha de inicio de la empresa en Arrancar. */
export class FechaAnteriorAlInicio extends DatoInvalido {
  readonly codigo = 'fecha_anterior_al_inicio';

  constructor(fechaDeInicio: string) {
    super(
      `La fecha de adquisición es anterior al inicio de la empresa (${fechaEnTexto(fechaDeInicio)}). Si la factura está ` +
        'en el Libro de compras, capitalícela desde «Por capitalizar». Si el bien ya estaba en el balance anterior, ' +
        'cárguelo como saldo inicial.',
      { fechaDeInicio },
    );
  }
}

/** No se halló un código libre al proponerlo: hay que escribirlo a mano. */
export class CodigoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'codigo_de_activo_no_disponible';

  constructor() {
    super('No se encontró un código libre para el activo. Escríbalo a mano.');
  }
}

/** El activo ya tiene movimientos, costos o componentes: no se elimina. */
export class ActivoConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_con_movimientos';

  constructor() {
    super('El activo ya tiene movimientos o componentes. Anule lo que tiene antes de eliminarlo.');
  }
}

/** El activo se borra con sus costos, y uno de ellos ya contó en meses anteriores al de su anulación. */
export class ActivoConCostosAnulados extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_con_costos_anulados';

  constructor(
    mensaje = 'Este activo tuvo costos que se anularon en otra fecha, por eso no se puede eliminar: hay que ' +
      'conservar su historial. Puede dejarlo sin costo o registrarle el costo correcto.',
  ) {
    super(mensaje);
  }
}

/** La acción solo se hace con un activo que está en uso. */
export class ActivoNoEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_no_en_uso';

  constructor(mensaje = 'Solo un activo en uso se marca como ocioso.') {
    super(mensaje);
  }
}

/** El activo ya está dado de baja y no se cambia. */
export class ActivoDadoDeBaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_dado_de_baja';

  constructor() {
    super('El activo está dado de baja y ya no se puede cambiar.');
  }
}

/** La empresa no tiene una clase activa para el inciso fiscal que pide el módulo de origen. */
export class SinClaseParaElInciso extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_clase_para_el_inciso';

  constructor() {
    super('Active o cree en Activos fijos una clase de ese tipo (por ejemplo, Plantaciones productivas) y reintente.');
  }
}

/** El activo lo creó otro módulo con su orden: solo ese módulo lo anula, lo da de baja o le cambia el costo. */
export class ActivoDeOtroModulo extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_de_otro_modulo';

  constructor() {
    super('Este activo lo registró otro módulo (por ejemplo Cultivos): cámbielo desde allá.');
  }
}
