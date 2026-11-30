import { AccesoDenegado, RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/**
 * El documento ya está registrado en la empresa activa (el mismo código, serie y número, o la misma FEL: un número
 * anulado tampoco se vuelve a usar). Trae su id en `detalles.documentoId` para que la pantalla ofrezca abrirlo.
 */
export class DocumentoRepetido extends RecursoDuplicado {
  override readonly codigo = 'documento_repetido';

  constructor(documentoId: string) {
    super('Ese documento ya está registrado en esta empresa.', { documentoId });
  }
}

/** El mes está declarado y el control de períodos declarados está encendido: se reabre el período para tocarlo. */
export class PeriodoDeclarado extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_declarado';

  constructor(periodo: string) {
    super(
      `El período ${periodo.slice(0, 7)} ya se declaró: reábralo en Libro de compras para registrar, anular o eliminar documentos de ese mes.`,
      { periodo },
    );
  }
}

/** Un cliente inactivo no recibe documentos nuevos. */
export class ClienteInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'cliente_inactivo';

  constructor() {
    super('El cliente está inactivo: reactívelo para registrarle ventas.');
  }
}

/** Un concepto de ingreso inactivo no se usa en líneas nuevas. */
export class ConceptoDeIngresoInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_de_ingreso_inactivo';

  constructor() {
    super('Uno de los conceptos de ingreso está inactivo: reactívelo o escoja otro.');
  }
}

/** Aviso (no bloquea) de que el mes del documento ya se declaró y habrá que rectificar. */
export function avisoDePeriodoDeclarado(periodo: string): string {
  return `El período ${periodo.slice(0, 7)} ya se declaró: rectifique su declaración.`;
}

/** El ajuste por notas de crédito no toca una retención de un período declarado. */
export function avisoDeRetencionDeUnPeriodoDeclarado(periodo: string): string {
  return `La retención del período ${periodo.slice(0, 7)} ya se declaró y no se ajustó por la nota de crédito: rectifique su declaración.`;
}

/**
 * Quien registra no puede crear clientes y el del DTE no existe como tal. `crear`: el NIT es nuevo; `agregar_papel`: ya
 * está en Terceros (p. ej. como proveedor) y solo falta darle el papel de cliente.
 */
export class ClienteNuevoSinPermiso extends AccesoDenegado {
  override readonly codigo = 'cliente_nuevo_sin_permiso';

  constructor(nit: string, accion: 'crear' | 'agregar_papel' = 'crear') {
    super(
      accion === 'crear'
        ? `El cliente de este DTE (NIT ${nit}) aún no existe y usted no puede crear clientes. Pida que lo creen en Clientes; la fila lo tomará sola.`
        : `El NIT ${nit} ya está en Terceros, pero todavía no es cliente, y usted no puede crear clientes. Pida que le den el papel de cliente en Clientes; la fila lo tomará sola.`,
      { nit, accion },
    );
  }
}
