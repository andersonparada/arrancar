import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { lotePermitido } from '../../dominio/lote.js';
import type { AlmacenDeLotes } from '../puertos/almacen-de-lotes.js';
import type { CatalogosDelKardex } from '../puertos/catalogos-del-kardex.js';

/** Un lote que se escribe al recibir, porque viene en la etiqueta y todavía no está en el artículo. */
export interface LoteNuevoSolicitado {
  codigo: string;
  fechaDeVencimiento: string | null;
  fechaDeFabricacion: string | null;
}

interface RenglonConLote {
  articuloId: string;
  loteId: string | null;
  loteNuevo?: LoteNuevoSolicitado | null;
}

/**
 * El lote del renglón; si trae uno nuevo, lo crea antes.
 * @throws RecursoNoEncontrado, LoteInvalido, o el de código repetido.
 */
export async function loteDelRenglon(
  { catalogos, lotes }: { catalogos: CatalogosDelKardex; lotes: AlmacenDeLotes },
  operador: Operador,
  renglon: RenglonConLote,
): Promise<string | null> {
  if (!renglon.loteNuevo) return renglon.loteId;
  const [articulo] = await catalogos.articulos([renglon.articuloId]);
  if (!articulo) throw new RecursoNoEncontrado('El artículo');
  const datos = lotePermitido(
    { manejaLotes: articulo.manejaLotes, manejaVencimiento: articulo.manejaVencimiento ?? false },
    { ...renglon.loteNuevo, observaciones: null },
  );
  return (await lotes.agregar(operador.empresaId, articulo.id, datos)).id;
}
