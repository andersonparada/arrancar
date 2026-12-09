import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** El cálculo necesita un concepto de sistema que la empresa no tiene sembrado (la siembra perezosa lo crea antes). */
export class ConceptoDeSistemaFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_de_sistema_faltante';

  constructor(clave: string) {
    super(`Falta el concepto de sistema «${clave}» en la empresa.`);
  }
}

/** Un concepto no trae su valor ni en la condición ni en el catálogo: no se inventa un monto. */
export class ValorDeConceptoFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'valor_de_concepto_faltante';

  constructor(codigoDelConcepto: string) {
    super(`El concepto ${codigoDelConcepto} no tiene valor: póngalo en la condición del trabajador o en el concepto.`);
  }
}

/** Un concepto con base `conceptos` o una fórmula nombra otro que no se calculó. */
export class ConceptoSinCalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_sin_calcular';

  constructor(codigoDelConcepto: string) {
    super(`El concepto ${codigoDelConcepto} se usa en un cálculo pero no está en la condición ni en el catálogo.`);
  }
}
