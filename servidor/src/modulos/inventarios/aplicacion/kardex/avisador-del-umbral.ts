import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { avisosDeUmbral, puedeSerBienDeUso, type RenglonParaElUmbral } from '../../dominio/aviso-de-umbral.js';
import type { RenglonDePlan } from '../../dominio/plan-de-documento.js';
import type { ActivosFijosDeInventarios } from '../puertos/activos-fijos-de-inventarios.js';
import type { ArticuloParaMovimiento } from '../puertos/catalogos-del-kardex.js';

/** Lo que el aviso necesita para armarse: los renglones y los artículos que usan. */
export interface RenglonesParaAvisar {
  renglones: readonly RenglonDePlan[];
  articulos: ReadonlyMap<string, ArticuloParaMovimiento>;
}

/**
 * Arma el aviso «¿es un bien de uso?» de la recepción, la entrada manual y el saldo inicial (AFI-9): pregunta el umbral
 * a Activos fijos por el mediador y, con Activos fijos inactivo o sin umbral, no avisa nada.
 */
export class AvisadorDelUmbral {
  constructor(private readonly activosFijos: ActivosFijosDeInventarios) {}

  async avisos(operador: Operador, { renglones, articulos }: RenglonesParaAvisar): Promise<string[]> {
    const paraAvisar = renglones.flatMap((renglon): RenglonParaElUmbral[] => {
      const articulo = articulos.get(renglon.articuloId);
      if (!articulo || !puedeSerBienDeUso(articulo.tipoDeInventario)) return [];
      return [
        {
          articuloNombre: articulo.nombre,
          tipoDeInventario: articulo.tipoDeInventario,
          costoTotal: renglon.costoTotal,
          cantidadEscrita: renglon.cantidadEscrita,
        },
      ];
    });
    if (paraAvisar.length === 0) return [];
    return avisosDeUmbral(paraAvisar, await this.activosFijos.umbralDeCapitalizacion(operador));
  }
}
