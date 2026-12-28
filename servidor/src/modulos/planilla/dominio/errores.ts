import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La fecha de vigencia no existe en el calendario o no tiene el formato `AAAA-MM-DD`. */
export class VigenciaInvalida extends DatoInvalido {
  readonly codigo = 'planilla_vigencia_invalida';

  constructor(fecha: string) {
    super(`«${fecha}» no es una fecha de vigencia válida (AAAA-MM-DD).`);
  }
}

/** La cifra de la ley no cumple su rango o su formato (fuente vacía, porcentaje fuera de 0 a 100…). */
export class ParametroLegalInvalido extends DatoInvalido {
  readonly codigo = 'planilla_parametro_invalido';
}

/** Se pidió una cifra de la ley para una fecha en que todavía no regía o que nadie ha cargado. */
export class ParametroSinVigencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_parametro_sin_vigencia';

  constructor(cifra: string, fecha: string) {
    super(`No hay «${cifra}» vigente al ${fecha}: soporte debe cargarla en Parámetros legales.`);
  }
}

/** La localidad elegida está inactiva: no se le registran fiestas locales. */
export class LocalidadInactiva extends DatoInvalido {
  readonly codigo = 'localidad_inactiva';

  constructor() {
    super('La localidad está inactiva: reactívela o elija otra.');
  }
}

/** El grupo de pago tiene condiciones de otra localidad: no se le puede fijar una localidad distinta. */
export class GrupoConCondicionesDeOtraLocalidad extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_grupo_con_condiciones_de_otra_localidad';

  constructor() {
    super('El grupo de pago tiene personas de otra localidad: cámbielas de grupo o deje el grupo sin localidad.');
  }
}

/** La empresa provisiona la indemnización pero la cifra de la provisión no está cargada. */
export class ProvisionDeIndemnizacionSinCifra extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_provision_indemnizacion_sin_cifra';

  constructor(fecha: string) {
    super(
      `La empresa provisiona la indemnización, pero no hay porcentaje vigente al ${fecha}: soporte debe cargar «provision_indemnizacion_fiscal_pct» en Parámetros legales, o la empresa poner la configuración «planilla.provisiones.indemnizacion» en «ninguna».`,
    );
  }
}

/** El descanso o la fecha ancla de un grupo ya usado no se mueve: cambiaría semanas ya pagadas. */
export class AnclaDelGrupoEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'ancla_del_grupo_en_uso';

  constructor() {
    super(
      'No se puede cambiar el día de descanso ni la fecha ancla: el grupo ya tiene planillas calculadas o aprobadas, o vacaciones registradas. Cree un grupo nuevo desde el período siguiente y revise el séptimo de la semana que cruza.',
    );
  }
}
