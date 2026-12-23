import type {
  DatosDeCicloCerrado,
  EntradaDelCierre,
  SalidaDelCierre,
} from '../../../../core/contratos/cultivos-cierres.contratos.js';
import type { RepartoDeAjusteDeCosto } from '../../../../core/contratos/inventarios-produccion.contratos.js';

type Reparto = RepartoDeAjusteDeCosto & { documentoId: string };

/** Las salidas de un reparto; sin deterioro, que la versión anterior no repartió. */
const salidasDe = ({ movimientoDeEntradaId, porSalida }: Reparto): SalidaDelCierre[] =>
  porSalida.map((salida) => ({ ...salida, movimientoDeEntradaId, deterioroCentavos: 0 }));

const entradaDe = (reparto: Reparto): EntradaDelCierre => ({
  movimientoDeEntradaId: reparto.movimientoDeEntradaId,
  documentoDeAjusteId: reparto.documentoId,
  tipoDeInventario: reparto.tipoDeInventario,
  tipoDeLaEntrada: reparto.tipoDeLaEntrada,
  absorbidoCentavos: reparto.absorbidoCentavos,
  sinSalidaCentavos: reparto.sinSalidaCentavos,
  deterioroCentavos: 0,
});

/**
 * El cierre de la versión 1 completado con lo que Inventarios dice de sus documentos (CU-CT-c §10): sus entradas y
 * salidas. El deterioro, que entonces no se repartió, va entero a su cuenta.
 */
export const cierreConRepartos = (datos: DatosDeCicloCerrado, repartos: readonly Reparto[]): DatosDeCicloCerrado => ({
  ...datos,
  entradas: repartos.map(entradaDe),
  salidas: repartos.flatMap(salidasDe),
});
