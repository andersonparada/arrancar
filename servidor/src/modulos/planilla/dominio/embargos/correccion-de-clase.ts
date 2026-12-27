/** Lo que se escribe al corregir un embargo común que era una pensión de alimentos (§43.19). */
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DatosDeDescuento } from '../datos-de-descuento.js';
import { validarAlimentosAtrasados } from '../reglas-de-descuento.js';
import { validarEnLaLiquidacion } from '../reglas-de-la-liquidacion.js';
import { COLUMNAS_DE_LA_ORDEN } from './columnas-de-la-orden.js';
import type { DatosDelOficio } from './datos-de-orden.js';
import { deLosAlimentos } from './datos-del-oficio.js';
import { CambioDeLaOrdenInvalido } from './errores-de-embargo.js';

/** Lo que dice el oficio de alimentos y la orden común no tenía. */
export interface AlimentosSegunElOficio {
  inicioSegunElOficio: DatosDelOficio['inicioSegunElOficio'];
  rigeDesde: string | null;
  alcanzaLoRetenido: DatosDelOficio['alcanzaLoRetenido'];
  traeAtrasos: DatosDelOficio['traeAtrasos'];
  montoDeAtrasos: string | null;
  alimentosAtrasadosDesde: string | null;
  /** Siempre se contesta: «no» si el oficio no lo dice. */
  alcanzaIndemnizacion: boolean;
}

/** Lo que la orden ya tiene y pesa en lo que se escribe. */
export interface OrdenComun {
  fechaDeNotificacion: string | null;
  forma: DatosDeDescuento['forma'];
  montoTotal: string | null;
  enLaLiquidacion: DatosDeDescuento['enLaLiquidacion'];
  montoEnLaLiquidacion: string | null;
  /** El último día del primer período en que ya se le retuvo. */
  primerPeriodoRetenido: string | null;
}

const centavos = (monto: string | null): number | null => (monto === null ? null : aCentavos(monto));

/** Con la orden rigiendo después de lo ya retenido, el oficio no está claro. @throws CambioDeLaOrdenInvalido */
function exigirQueRijaDesdeLoRetenido(rigeDesde: string | null, { primerPeriodoRetenido }: OrdenComun): void {
  if (rigeDesde === null || primerPeriodoRetenido === null || rigeDesde <= primerPeriodoRetenido) return;
  throw new CambioDeLaOrdenInvalido(
    'La fecha desde la que rige es posterior a planillas en las que ya se retuvo: pida aclaración al juzgado.',
  );
}

/** La medida del finiquito que la orden ya tiene, vista como de alimentos. */
function exigirMedida({ forma, enLaLiquidacion, ...orden }: OrdenComun, alcanzaIndemnizacion: boolean): void {
  validarEnLaLiquidacion({
    clase: 'embargo_alimentos',
    alcanzaIndemnizacion,
    forma,
    enLaLiquidacion,
    montoTotalCentavos: centavos(orden.montoTotal),
    montoEnLaLiquidacionCentavos: centavos(orden.montoEnLaLiquidacion),
  });
}

/**
 * Las columnas de la orden como alimentos, con los nombres de la base, revisadas con las reglas del registro. Los atrasos
 * de más de seis meses se aceptan, como al registrar: esa orden se mide como común y la planilla lo avisa.
 * @throws CambioDeLaOrdenInvalido, DescuentoInvalido o DatoInvalido de la familia `DescuentoEnLaLiquidacion*`.
 */
export function comoAlimentos(escrito: AlimentosSegunElOficio, orden: OrdenComun): Record<string, unknown> {
  const clase = 'embargo_alimentos' as const;
  const { alimentosAtrasadosDesde, alcanzaIndemnizacion } = escrito;
  const { fechaDeNotificacion } = orden;
  validarAlimentosAtrasados({ clase, alimentosAtrasadosDesde });
  const delOficio = deLosAlimentos(escrito, { clase, fechaDeNotificacion, alimentosAtrasadosDesde });
  exigirQueRijaDesdeLoRetenido(delOficio.rigeDesde, orden);
  exigirMedida(orden, alcanzaIndemnizacion);
  const columnas = Object.entries(delOficio).map(([campo, valor]) => [
    COLUMNAS_DE_LA_ORDEN[campo as keyof typeof delOficio],
    valor,
  ]);
  return {
    clase,
    alcanza_indemnizacion: alcanzaIndemnizacion,
    alimentos_atrasados_desde: alimentosAtrasadosDesde,
    ...Object.fromEntries(columnas),
  };
}
