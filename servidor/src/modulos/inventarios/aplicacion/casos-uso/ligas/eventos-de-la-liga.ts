import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeEntradaFacturada } from '../../../../core/contratos/inventarios-por-facturar.contratos.js';
import { deDiezmilesimas } from '../../../dominio/decimales.js';
import type { LigaGuardada } from '../../puertos/ligas-por-facturar.js';

/** Lo que dicen `entrada_facturada` y `entrada_desligada`. */
export function datosDeLaLiga(operador: Operador, liga: LigaGuardada, proveedorId: string): DatosDeEntradaFacturada {
  return {
    empresaId: operador.empresaId,
    documentoId: liga.id,
    fecha: liga.fecha,
    documentoDeCompraId: liga.documentoDeCompraId,
    proveedorId,
    renglones: liga.renglones.map((renglon) => ({
      entradaId: renglon.entradaId,
      movimientoId: renglon.movimientoId,
      articuloId: renglon.articuloId,
      lineaDeCompraId: renglon.lineaId,
      cantidad: deDiezmilesimas(renglon.cantidad),
      costoRecibidoCentavos: Number(renglon.costoRecibido),
      costoFacturadoCentavos: Number(renglon.costoFacturado),
    })),
  };
}
