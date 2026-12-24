import { esEmbargo, type DatosDeDescuento } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { DatosDelOficio } from '../../../dominio/embargos/datos-de-orden.js';
import type { OrdenDeEmbargoDto } from '../../dto/orden-de-embargo.dto.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { TipoDeAutorizacion } from '../../../dominio/embargos/datos-de-autorizacion.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ColumnasDeLaOrden } from '../../puertos/puertos-de-embargos.js';
import { AVISO_POR_AUTORIZAR, type SolicitudesDeEmbargo } from '../embargos/solicitudes-de-embargo.js';

const dinero = (centavos: number | null) => (centavos === null ? null : deCentavos(centavos));

/** Cada dato que puede pedir segunda persona: su columna y su valor como lo guarda la base. */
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

type Campo = keyof typeof COLUMNAS;

const LO_QUE_PIDE = (Object.keys(COLUMNAS) as Campo[]).filter(
  (campo) => campo !== 'fechaDeNotificacion' && campo !== 'alimentosAtrasadosDesde',
);

const CAMPOS_DEL_TIPO: Partial<Record<TipoDeAutorizacion, readonly Campo[]>> = {
  corregir_recepcion: ['fechaDeNotificacion'],
  corregir_alimentos_atrasados: ['alimentosAtrasadosDesde'],
  corregir_lo_que_pide: LO_QUE_PIDE,
};

const columnasDe = (datos: DatosDeDescuento, campos: readonly Campo[]): ColumnasDeLaOrden =>
  Object.fromEntries(campos.map((campo) => [COLUMNAS[campo][0], COLUMNAS[campo][1](datos)]));

/** Solo lo que de verdad cambia, con el dato de antes y el pedido. */
function cambioDe(antes: DatosDeDescuento, despues: DatosDeDescuento, campos: readonly Campo[]) {
  const distintos = campos.filter((campo) => COLUMNAS[campo][1](antes) !== COLUMNAS[campo][1](despues));
  return { anterior: columnasDe(antes, distintos), nuevo: columnasDe(despues, distintos) };
}

/** Los atrasos como estaban; una orden sin completar se sigue midiendo como poco clara (§43.3 a). */
function atrasosDeAntes(antes: DatosDeDescuento, orden: OrdenDeEmbargoDto | null) {
  const supuestos = antes.alimentosAtrasadosDesde === null ? ('no_esta_claro' as const) : ('si' as const);
  return { traeAtrasos: orden?.traeAtrasos ?? supuestos, montoDeAtrasos: orden?.montoDeAtrasos ?? null };
}

/**
 * El cambio de los atrasos son dos tablas: la fecha, del descuento, y lo demás, de la orden. El dato de antes es el que
 * queda guardado mientras se autoriza, no el de la ficha: en una orden sin completar difieren.
 */
function cambioConLosAtrasos(
  cambio: { anterior: ColumnasDeLaOrden; nuevo: ColumnasDeLaOrden },
  orden: { guardada: ReturnType<typeof atrasosDeAntes>; pedida: DatosDelOficio },
) {
  const columnas = [
    ['trae_atrasos', 'traeAtrasos'],
    ['monto_de_atrasos', 'montoDeAtrasos'],
  ] as const;
  for (const [columna, campo] of columnas) {
    const anterior = orden.guardada[campo];
    if (anterior === orden.pedida[campo]) continue;
    cambio.anterior[columna] = anterior;
    cambio.nuevo[columna] = orden.pedida[campo];
  }
  return cambio;
}

interface Correccion {
  descuento: DescuentoProgramado;
  antes: DatosDeDescuento;
  motivo?: string | null | undefined;
  oficio: DatosDelOficio | null;
  ordenAnterior: OrdenDeEmbargoDto | null;
}

/** Lo común de cada solicitud: la orden, dónde está y por qué. */
function datosDeLaSolicitud(pedido: ReturnType<DescuentoProgramado['instantanea']>, motivo?: string | null) {
  return {
    empresaId: pedido.empresaId.valor,
    descuentoId: pedido.id.valor,
    localidadId: pedido.localidadId,
    grupoDePagoId: pedido.grupoDePagoId,
    motivo: motivoValido(motivo ?? '') ?? 'Corrección de un embargo que compite con otra orden',
  };
}

/** Pide una autorización por tipo y deja el dato de antes. */
async function pedirCadaTipo(
  solicitudes: SolicitudesDeEmbargo,
  correccion: Correccion,
  tipos: readonly TipoDeAutorizacion[],
): Promise<DatosDelOficio> {
  const { descuento, antes, motivo, ordenAnterior } = correccion;
  const pedido = descuento.instantanea();
  const orden = datosDeLaSolicitud(pedido, motivo);
  let oficio = correccion.oficio!;
  for (const tipo of tipos) {
    const campos = CAMPOS_DEL_TIPO[tipo] ?? [];
    descuento.conservar(Object.fromEntries(campos.map((campo) => [campo, antes[campo]])));
    let cambio = cambioDe(antes, pedido, campos);
    if (tipo === 'corregir_alimentos_atrasados') {
      const guardada = atrasosDeAntes(antes, ordenAnterior);
      cambio = cambioConLosAtrasos(cambio, { guardada, pedida: oficio });
      oficio = { ...oficio, ...guardada };
    }
    await solicitudes.pedir({ ...orden, tipo, cambio });
  }
  return oficio;
}

/**
 * Tras corregir un embargo: lo que compite con otra orden vuelve al dato de antes y queda solicitado; lo demás se guarda.
 * @returns el aviso de que queda por autorizar, o nada, y el oficio que se puede guardar ya.
 */
export async function dejarPorAutorizar(
  solicitudes: SolicitudesDeEmbargo,
  correccion: Correccion,
): Promise<{ avisos: AvisoDePago[]; oficio: DatosDelOficio | null }> {
  const pedido = correccion.descuento.instantanea();
  if (!esEmbargo(pedido.clase)) return { avisos: [], oficio: null };
  const todos = Object.keys(COLUMNAS) as Campo[];
  const tipos = await solicitudes.reglas.tiposPorAutorizar(pedido.id.valor, columnasDe(pedido, todos));
  const oficio = await pedirCadaTipo(solicitudes, correccion, tipos);
  return { avisos: tipos.length > 0 ? [AVISO_POR_AUTORIZAR] : [], oficio };
}
