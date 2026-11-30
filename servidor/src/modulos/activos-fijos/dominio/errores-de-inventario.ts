import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del inventario físico o de su conteo no cumple sus reglas. */
export class InventarioInvalido extends DatoInvalido {
  readonly codigo = 'inventario_invalido';
}

/** Ya hay un inventario en curso para esa localidad (o para toda la empresa). */
export class InventarioEnCursoEnLaLocalidad extends ReglaDeNegocioInfringida {
  readonly codigo = 'inventario_en_curso_en_la_localidad';

  constructor(numero: number) {
    super(`Ya hay un inventario en curso para esa localidad (el número ${numero}): ciérrelo o anúlelo primero.`, {
      numero,
    });
  }
}

/** El inventario ya se cerró o se anuló: no admite más conteo ni cambios. */
export class InventarioNoEnCurso extends ReglaDeNegocioInfringida {
  readonly codigo = 'inventario_no_en_curso';

  constructor() {
    super('El inventario ya está cerrado o anulado.');
  }
}

/** Al cerrar quedan activos sin contar: hay que confirmar que se dejan como no encontrados. */
export class InventarioConPendientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'inventario_con_pendientes';

  constructor(pendientes: number) {
    super(`Quedan ${pendientes} activos sin contar. Confirme para dejarlos como no encontrados.`, { pendientes });
  }
}

/** La baja por faltante pide más unidades de las que el inventario cerrado propuso, o no la propuso. */
export class FaltanteNoPropuesto extends ReglaDeNegocioInfringida {
  readonly codigo = 'faltante_no_propuesto';

  constructor(codigoDelActivo: string, propuestas: number) {
    super(
      `El inventario no propone dar de baja esas unidades de ${codigoDelActivo} (propone ${propuestas}). Cierre el inventario o corrija la cantidad.`,
      { codigoDelActivo, propuestas },
    );
  }
}

/** El traslado ligado a un inventario no es uno de los que el inventario cerrado propuso. */
export class TrasladoNoPropuesto extends ReglaDeNegocioInfringida {
  readonly codigo = 'traslado_no_propuesto';

  constructor(codigoDelActivo: string) {
    super(`El inventario no propone trasladar ${codigoDelActivo} a esa localidad.`, { codigoDelActivo });
  }
}
