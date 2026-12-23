import { ref, watch, type Ref } from 'vue';
import { apiDocumentos } from '../../servicios/documentos.api';
import type { ConceptoDeGasto } from '../../servicios/conceptos-de-gasto.api';
import type { EdicionDeDocumento } from './edicion-de-documento';
import { proponerMarcaDeLaNota, type MarcaDeLineaDeFactura } from './marca-de-la-nota';
import { familiaDelCodigo } from './tipos-de-documento-sat';

/**
 * Al elegir la factura del libro que corrige una nota de crédito, propone la marca de activo fijo en sus líneas. Si la
 * ficha no se puede traer (sin permiso, sin conexión) queda la del concepto y el usuario la ajusta.
 */
export function usarMarcaDeLaNota(edicion: EdicionDeDocumento, conceptos: Readonly<Ref<ConceptoDeGasto[]>>): void {
  const factura = ref<MarcaDeLineaDeFactura[]>([]);
  const idDeLaFactura = () =>
    familiaDelCodigo(edicion.tipoDte) === 'nota_de_credito' ? edicion.documentoAfectadoId : null;

  watch(idDeLaFactura, async (id) => {
    const ficha = id ? await apiDocumentos.obtener(id).catch(() => null) : null;
    if (id === idDeLaFactura()) factura.value = ficha?.lineas ?? [];
  });
  watch([factura, () => edicion.lineas.map(({ conceptoId }) => conceptoId).join()], ([marcas], [antes]) => {
    // Sin factura, ahora ni antes, no hay nada que proponer ni que devolver al concepto.
    if (marcas.length > 0 || antes.length > 0) proponerMarcaDeLaNota(edicion.lineas, marcas, conceptos.value);
  });
}
