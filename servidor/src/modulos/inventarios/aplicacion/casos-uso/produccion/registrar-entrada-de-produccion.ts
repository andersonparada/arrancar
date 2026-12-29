import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { planDeEntradaDeProduccion } from '../../../dominio/entrada-de-produccion.js';
import { exigirMismasFechas, lotePermitido } from '../../../dominio/lote.js';
import type { RenglonDePlan } from '../../../dominio/plan-de-documento.js';
import { RegistroConOrigen } from '../../kardex/registro-con-origen.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';
import type { DependenciasDeProduccion } from './dependencias-de-produccion.js';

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
 * costo fijo que calculó el origen. Responde el costo; es idempotente por origen. Un renglón puede traer `lote: { codigo }`:
 * se usa el lote del artículo con ese código (sin distinguir mayúsculas) o se crea si no existe.
 */
export class RegistrarEntradaDeProduccion extends RegistroConOrigen<Datos> {
  constructor(private readonly dependenciasDeProduccion: DependenciasDeProduccion) {
    super(dependenciasDeProduccion, 'entrada_de_produccion');
  }

  protected override async loteDe(operador: Operador, renglon: Datos['renglones'][number]): Promise<string | null> {
    if (!renglon.lote) return super.loteDe(operador, renglon);
    if (renglon.loteId) throw new DocumentoInvalido('Elija un lote o escriba uno nuevo, no los dos.');
    const [articulo] = await this.dependenciasDeProduccion.catalogos.articulos([renglon.articuloId]);
    if (!articulo) throw new RecursoNoEncontrado('El artículo');
    return this.loteDelCodigo(operador, articulo, renglon.lote);
  }

  private async loteDelCodigo(
    operador: Operador,
    articulo: ArticuloParaMovimiento,
    pedido: NonNullable<Datos['renglones'][number]['lote']>,
  ): Promise<string> {
    const { lotes } = this.dependenciasDeProduccion;
    const { fechaDeVencimiento = null, fechaDeFabricacion = null } = pedido;
    const codigo = pedido.codigo.trim().toUpperCase();
    const existente = (await lotes.listar(articulo.id)).find((lote) => lote.codigo.toUpperCase() === codigo);
    if (existente) {
      exigirMismasFechas(existente, pedido);
      return existente.id;
    }
    const datos = lotePermitido(
      { manejaLotes: articulo.manejaLotes, manejaVencimiento: articulo.manejaVencimiento ?? false },
      { codigo: pedido.codigo, fechaDeVencimiento, fechaDeFabricacion, observaciones: null },
    );
    return (await lotes.agregar(operador.empresaId, articulo.id, datos)).id;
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
