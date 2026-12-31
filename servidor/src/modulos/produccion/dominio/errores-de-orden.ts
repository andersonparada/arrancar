import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { Aprovechamiento } from './aprovechamiento.js';

/** Lo escrito del lote no cuadra (falta una causa, una nota o una cantidad). */
export class LoteMalEscrito extends DatoInvalido {
  readonly codigo = 'lote_invalido';
}

export class RecetaSinVersionEnLaFecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'receta_sin_version_en_la_fecha';

  constructor() {
    super('La receta no estaba en uso en esa fecha.');
  }
}

export class RecetaNoEsPorLote extends ReglaDeNegocioInfringida {
  readonly codigo = 'receta_no_es_por_lote';

  constructor() {
    super('Esta receta se hace al vender: no se anota por lote.');
  }
}

export interface IngredienteSinExplicar {
  renglonId: string;
  nombre: string;
}

/** Algo se apartó de la receta más de lo permitido y nadie dijo qué pasó. */
export class FaltaExplicarLaDiferencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_explicar_la_diferencia';

  constructor(ingredientes: IngredienteSinExplicar[], rendimiento: boolean, aprovechamiento?: Aprovechamiento) {
    const detalles = { ingredientes, rendimiento, ...(aprovechamiento ? { aprovechamiento } : {}) };
    super('Diga qué pasó con lo que no coincide con la receta.', detalles);
  }
}

export class FaltaExistenciaEnLosLotes extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_existencia_en_los_lotes';

  constructor(nombre: string) {
    super(`No hay suficiente de «${nombre}» sin vencer en esa bodega.`);
  }
}

export class ProductoYaUsado extends ReglaDeNegocioInfringida {
  readonly codigo = 'producto_ya_usado';

  constructor(detalle: string) {
    super(
      `Parte de lo que salió de este lote ya se usó o se vendió. ${detalle} Anótelo con un ajuste: ` +
        'por ejemplo, si anotó 45 y eran 40, registre un faltante de 5.',
    );
  }
}

export class LoteYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_ya_anulado';

  constructor() {
    super('El lote ya está anulado.');
  }
}
