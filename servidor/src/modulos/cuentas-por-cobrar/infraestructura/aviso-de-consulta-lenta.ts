import { OperacionOcupada } from '../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { codigoDePostgres } from '../../core/compartido/infraestructura/errores-de-postgres.js';

/** PostgreSQL canceló la consulta por tiempo. */
const CONSULTA_CANCELADA = '57014';

export class ConsultaDemasiadoLenta extends OperacionOcupada {
  override readonly codigo = 'consulta_demasiado_lenta';

  constructor() {
    super('La consulta tardó demasiado. Intente de nuevo.');
  }
}

function traducir(error: unknown): never {
  throw codigoDePostgres(error) === CONSULTA_CANCELADA ? new ConsultaDemasiadoLenta() : error;
}

/** La misma unidad de trabajo, con la consulta cancelada por tiempo dicha como error esperado y sin texto de la base. */
export function conAvisoDeConsultaLenta(unidad: UnidadDeTrabajo): UnidadDeTrabajo {
  return {
    ejecutar: (contexto, trabajo) => unidad.ejecutar(contexto, trabajo),
    consultar: (contexto, trabajo) => unidad.consultar(contexto, trabajo).catch(traducir),
    aislar: (trabajo) => unidad.aislar(trabajo),
    ejecutarEnEmpresaNueva: (empresaId, trabajo) => unidad.ejecutarEnEmpresaNueva(empresaId, trabajo),
    ejecutarEnOtraCuenta: (contexto, trabajo) => unidad.ejecutarEnOtraCuenta(contexto, trabajo),
  };
}
