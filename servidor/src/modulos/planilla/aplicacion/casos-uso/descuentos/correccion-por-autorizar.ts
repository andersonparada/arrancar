import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esEmbargo, type DatosDeDescuento } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import { columnasDeLaOrden, oficioSinLoRetenido } from '../../../dominio/embargos/columnas-de-la-orden.js';
import type { DatosDelOficio } from '../../../dominio/embargos/datos-de-orden.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { OrdenDeEmbargoDto } from '../../dto/orden-de-embargo.dto.js';
import type { ColumnasDeLaOrden } from '../../puertos/puertos-de-embargos.js';
import { pedirLoQueNoHaceUnaSola } from '../embargos/pedir-lo-que-no-hace-una-sola.js';
import { AVISO_POR_AUTORIZAR, type SolicitudesDeEmbargo } from '../embargos/solicitudes-de-embargo.js';

const dinero = (centavos: number | null) => (centavos === null ? null : deCentavos(centavos));

/** Cada dato del descuento que puede pedir segunda persona: su columna y su valor como lo guarda la base. */
const COLUMNAS = {
  fechaDeNotificacion: ['fecha_de_notificacion', (d) => d.fechaDeNotificacion],
  alimentosAtrasadosDesde: ['alimentos_atrasados_desde', (d) => d.alimentosAtrasadosDesde],
  forma: ['forma', (d) => d.forma],
  cuotaCentavos: ['cuota', (d) => dinero(d.cuotaCentavos)],
  porcentaje: ['porcentaje', (d) => d.porcentaje],
  montoTotalCentavos: ['monto_total', (d) => dinero(d.montoTotalCentavos)],
  fechaDeInicio: ['fecha_de_inicio', (d) => d.fechaDeInicio],
  incluyeBonificacion: ['incluye_bonificacion', (d) => d.incluyeBonificacion],
  alcanzaAguinaldoYBono14: ['alcanza_aguinaldo_y_bono14', (d) => d.alcanzaAguinaldoYBono14],
  enLaLiquidacion: ['en_la_liquidacion', (d) => d.enLaLiquidacion],
  montoEnLaLiquidacionCentavos: ['monto_en_la_liquidacion', (d) => dinero(d.montoEnLaLiquidacionCentavos)],
  alcanzaIndemnizacion: ['alcanza_indemnizacion', (d) => d.alcanzaIndemnizacion],
} satisfies Partial<Record<keyof DatosDeDescuento, [string, (d: DatosDeDescuento) => unknown]>>;

const CAMPOS = Object.keys(COLUMNAS) as (keyof typeof COLUMNAS)[];

const columnasDe = (datos: DatosDeDescuento): ColumnasDeLaOrden =>
  Object.fromEntries(CAMPOS.map((campo) => [COLUMNAS[campo][0], COLUMNAS[campo][1](datos)]));

interface Correccion {
  descuento: DescuentoProgramado;
  antes: DatosDeDescuento;
  motivo?: string | null | undefined;
  oficio: DatosDelOficio | null;
  ordenAnterior: OrdenDeEmbargoDto | null;
}

export interface LoQueSeGuarda {
  avisos: AvisoDePago[];
  /** El oficio que se puede guardar ya; nulo en lo que no es embargo. */
  oficio: DatosDelOficio | null;
  /** Una orden rellenada sigue sin completar mientras algo de ella espere a otra persona. */
  porCompletar: boolean;
}

/** Lo guardado y lo pedido, del descuento y de su orden; «al beneficiario» conserva el nombre guardado. */
function cambioDe({ descuento, antes, oficio, ordenAnterior }: Correccion) {
  const receptor = oficio!.entregaOrdenada === 'al_beneficiario' && ordenAnterior?.receptorOrdenado;
  const pedido = receptor ? { ...oficio!, receptorOrdenado: receptor } : oficio!;
  return {
    anterior: { ...columnasDeLaOrden(ordenAnterior), ...columnasDe(antes) },
    nuevo: { ...columnasDeLaOrden(pedido), ...columnasDe(descuento.instantanea()) },
  };
}

/** Devuelve al descuento en memoria lo que espera a otra persona. */
function conservarLoRetenido({ descuento, antes }: Correccion, retenidas: ReadonlySet<string>): void {
  const campos = CAMPOS.filter((campo) => retenidas.has(COLUMNAS[campo][0]));
  descuento.conservar(Object.fromEntries(campos.map((campo) => [campo, antes[campo]])));
}

/**
 * Tras corregir un embargo: lo que compite con otra orden vuelve al dato de antes y queda solicitado; lo demás se guarda.
 * @returns el aviso de que queda por autorizar, o nada, y lo que se puede guardar ya.
 */
export async function dejarPorAutorizar(
  solicitudes: SolicitudesDeEmbargo,
  correccion: Correccion,
): Promise<LoQueSeGuarda> {
  const { empresaId, id, clase, localidadId, grupoDePagoId } = correccion.descuento.instantanea();
  if (!esEmbargo(clase)) return { avisos: [], oficio: null, porCompletar: false };
  const { tipos, retenidas } = await pedirLoQueNoHaceUnaSola(solicitudes, {
    ubicacion: { empresaId: empresaId.valor, descuentoId: id.valor, localidadId, grupoDePagoId },
    ...cambioDe(correccion),
    motivo: motivoValido(correccion.motivo ?? '') ?? 'Corrección de un embargo que compite con otra orden',
  });
  conservarLoRetenido(correccion, retenidas);
  const { oficio, ordenAnterior } = correccion;
  const deLaOrden = Object.keys(columnasDeLaOrden(null)).some((columna) => retenidas.has(columna));
  return {
    avisos: tipos.length > 0 ? [AVISO_POR_AUTORIZAR] : [],
    oficio: oficioSinLoRetenido(oficio!, ordenAnterior, retenidas),
    porCompletar: deLaOrden && (ordenAnterior?.porCompletar ?? false),
  };
}
