import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { planDeEntradaDeProduccion } from '../../../dominio/entrada-de-produccion.js';
import type { RenglonDePlan } from '../../../dominio/plan-de-documento.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { RegistroConOrigen } from '../../kardex/registro-con-origen.js';
import type { RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';

type Datos = OrdenesEntreModulos['inventarios.registrar_entrada_de_produccion']['datos'];

/** El costo fijo que trae el origen: centavos enteros, nunca negativos. */
function costoDelRenglon(centavos: number): bigint {
  if (!Number.isSafeInteger(centavos) || centavos < 0) {
    throw new DocumentoInvalido('El costo de cada renglón va en centavos enteros, sin negativos.');
  }
  return BigInt(centavos);
}

/**
 * La orden `inventarios.registrar_entrada_de_produccion`: mete a la bodega lo producido (cosecha, producto terminado) al
 * costo fijo que calculó el origen. Responde el costo; es idempotente por origen.
 */
export class RegistrarEntradaDeProduccion extends RegistroConOrigen<Datos> {
  constructor(dependencias: DependenciasDelKardex) {
    super(dependencias, 'entrada_de_produccion');
  }

  protected planDe(orden: Datos, resueltos: RenglonesResueltos) {
    const renglones: RenglonDePlan[] = resueltos.renglones.map((renglon, i) => ({
      ...renglon,
      costoTotal: costoDelRenglon(orden.renglones[i]!.costoCentavos),
    }));
    return planDeEntradaDeProduccion({
      fecha: orden.fecha,
      bodegaId: orden.bodegaId,
      origen: orden.origen,
      observaciones: orden.observaciones ?? null,
      renglones,
    });
  }
}
