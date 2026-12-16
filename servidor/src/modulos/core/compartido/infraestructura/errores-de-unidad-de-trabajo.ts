/** Errores de programación de la unidad de trabajo: se detectan en desarrollo y nunca llegan al usuario. */

/** Error de programación: se consultó la base de datos sin abrir antes una unidad de trabajo. */
export class ConsultaFueraDeUnidadDeTrabajo extends Error {
  constructor() {
    super('Consulta fuera de una unidad de trabajo: sin contexto, la seguridad por filas no sabe qué mostrar.');
  }
}

/** Error de programación: un caso de uso intentó trabajar con otro contexto dentro de la misma transacción. */
export class ContextoDistintoEnLaTransaccion extends Error {
  constructor() {
    super('Una unidad de trabajo anidada no puede cambiar de empresa, cuenta o usuario.');
  }
}

/** Error de programación: se abrió una empresa nueva mientras otra seguía abierta en la misma transacción. */
export class EmpresaNuevaYaEnCurso extends Error {
  constructor() {
    super('Ya hay una empresa nueva en curso en esta transacción: no se puede abrir otra al mismo tiempo.');
  }
}

/** Error de programación: se pidió trabajar como «empresa nueva» con una empresa que ya existía o que el trabajo no creó. */
export class EmpresaNoEsNueva extends Error {
  constructor() {
    super('Solo se puede cambiar a una empresa recién creada en esta transacción, no a una que ya existía.');
  }
}

/** Error de programación: se abrió una consulta de solo lectura con una unidad de trabajo ya en curso. */
export class ConsultaDentroDeUnaUnidadDeTrabajo extends Error {
  constructor() {
    super('Una consulta de solo lectura no puede abrirse dentro de una unidad de trabajo en curso.');
  }
}
