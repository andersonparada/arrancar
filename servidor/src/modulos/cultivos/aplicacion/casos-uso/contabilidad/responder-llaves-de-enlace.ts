import type { LlaveDeEnlace, RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';

/** Las dos llaves del rol `perdidas_agricolas`: la pérdida con acta (notarial, de la SAT o denuncia) y la que no la tiene. */
export const LLAVES_DE_PERDIDAS: readonly LlaveDeEnlace[] = [
  { llave: 'con_acta', nombre: 'Pérdida con acta (notarial, de la SAT o denuncia)', activo: true },
  { llave: 'sin_acta', nombre: 'Pérdida sin acta (informe técnico o sin soporte)', activo: true },
];

/**
 * Responde la pregunta `contabilidad.llaves_de_enlace` con lo que Cultivos enlaza a una cuenta contable. Hoy solo dice las
 * llaves de las pérdidas agrícolas (con acta o sin acta); las de cultivos y localidades llegan con la carga inicial (CU-9).
 */
export class ResponderLlavesDeEnlaceDeCultivos {
  ejecutar({ rol }: { rol: RolDeCuenta }): LlaveDeEnlace[] | null {
    return rol === 'perdidas_agricolas' ? [...LLAVES_DE_PERDIDAS] : null;
  }
}
