import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { desgloseDelCierre, type DesgloseDelCierre } from '../../../dominio/desglose-del-cierre.js';
import type { InventarioParaCerrar } from '../../puertos/cierres.js';
import type { AjusteEnInventarios } from './ajustar-en-inventarios.js';
import type { CierrePreparado } from './preparar-cierre.js';

/**
 * A qué corresponde cada centavo del cierre: lo que Inventarios repartió de sus ajustes y, si hay deterioro, qué parte toca a
 * lo que sigue en bodega y a cada salida ya hecha (después de los ajustes y con la fecha del cierre).
 */
export async function desglosarElCierre(
  inventario: InventarioParaCerrar,
  operador: Operador,
  { preparado, ajuste }: { preparado: CierrePreparado; ajuste: AjusteEnInventarios },
): Promise<DesgloseDelCierre> {
  const { deterioros } = preparado.liquidacion;
  const deterioro =
    deterioros.length === 0
      ? []
      : await inventario.desglosar(operador, {
          fecha: preparado.fecha,
          documentosDeEntrada: [...new Set(deterioros.map((d) => d.renglon.documentoDeInventarioId))],
          cosechas: [...new Set(deterioros.map((d) => d.renglon.cosechaId))],
          partes: deterioros.map((d) => ({
            movimientoDeEntradaId: d.renglon.movimientoId,
            montoCentavos: d.deterioroCentavos,
          })),
        });
  return desgloseDelCierre({ ajustes: ajuste.repartos, deterioro });
}
