import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CompraLigadaEnGanaderia } from '../../../dominio/errores-de-salidas.js';
import type { CandadoDeRespaldos } from '../../puertos/candado-de-respaldos.js';
import type { ComprasLigadasAlLibro, MarcadorDeDocumentosAnulados } from '../../puertos/lineas-de-compras.js';
import type { RepositorioCompras } from '../../puertos/repositorio-de-salidas.js';
import { mensajeDeCompraLigada } from '../compras/fichas-de-compras.js';

/** Lo que traen los avisos `libro-de-compras.documento_por_anular` y `…_por_eliminar`. */
export interface AvisoDeDocumentoDeCompra {
  documentoId: string;
  /** Presente al anular: `fel_anulada_por_el_emisor` es un hecho externo que no se puede vetar. */
  causa?: string;
}

export class RechazarDocumentoLigadoAUnaCompra {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      comprasLigadas: ComprasLigadasAlLibro;
      repositorio: RepositorioCompras;
    },
  ) {}

  /**
   * Responde a los avisos del Libro de compras (dentro de la transacción del libro, con la RLS de quien anula): si el
   * documento está ligado a una compra de ganado vigente, lo rechaza. Pregunta por la función `security definer` (un
   * contador puede no tener la finca de la compra) y solo muestra el número si el operador puede ver esa compra. Si el
   * emisor anuló la FEL en la SAT no se puede vetar: no hace nada.
   * @throws CompraLigadaEnGanaderia si el documento está ligado a una compra vigente.
   */
  ejecutar(operador: Operador, aviso: AvisoDeDocumentoDeCompra): Promise<void> {
    const { unidadDeTrabajo, comprasLigadas, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (aviso.causa === 'fel_anulada_por_el_emisor') return;
      const ligada = await comprasLigadas.delDocumento(aviso.documentoId);
      if (!ligada) return;
      const visible = await repositorio.buscar(Identificador.desde(ligada.compraId));
      throw new CompraLigadaEnGanaderia(mensajeDeCompraLigada(visible ? ligada : null));
    });
  }
}

export class MarcarVentaConDocumentoAnulado {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      candado: CandadoDeRespaldos;
      marcador: MarcadorDeDocumentosAnulados;
    },
  ) {}

  /**
   * Responde a los avisos de los módulos de ventas: la venta de ganado ligada al documento queda marcada «documento
   * anulado» y vuelve a la lista de ventas sin documento. No la anula: el ganado ya salió. Idempotente.
   */
  ejecutar(operador: Operador, datos: { modulo: string; documentoId: string }): Promise<void> {
    const { unidadDeTrabajo, candado, marcador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Quien está ligando termina primero: así la marca ve la liga que acaba de confirmar.
      await candado.tomarCompartido();
      await marcador.marcar(datos.modulo, datos.documentoId);
    });
  }
}
