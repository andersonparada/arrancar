import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  DeclaracionDeIgss,
  EstadoDeDeclaracion,
  EstadoDelPagoDeIsr,
  PagoDeIsrRetenido,
  ResumenDelMes,
} from '../../dominio/declaraciones/datos-de-declaracion.js';
import { avisosDelResumen, type AvisoDeDeclaracion } from '../../dominio/declaraciones/avisos-de-declaracion.js';
import { totalDeCuotas } from '../../dominio/declaraciones/reglas-de-declaracion.js';
import type { VistaDeMontos } from './planilla.dto.js';

/** La declaración del IGSS tal como la ve la pantalla. El dinero va como texto, o `null` sin ver montos. */
export interface DeclaracionDto {
  id: string;
  mes: string;
  estado: EstadoDeDeclaracion;
  /** Sin cifras por alcance parcial (PL-10d): dinero, conteos y textos libres salen en `null`. */
  cifrasOcultas: boolean;
  trabajadores: number | null;
  base: string | null;
  laboral: string | null;
  patronal: string | null;
  irtra: string | null;
  intecap: string | null;
  total: string | null;
  numeroDePlanillaIgss: string | null;
  fechaDePresentacion: string | null;
  pagoMovimientoId: string | null;
  fechaDePago: string | null;
  observaciones: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** Personas declaradas cuya relación empezó en el mes; `null` en una declaración anulada. */
  altas: number | null;
  /** Personas declaradas cuya relación terminó en el mes; `null` en una declaración anulada. */
  bajas: number | null;
  avisos: AvisoDeDeclaracion[];
}

/**
 * Las cifras de un mes que todavía no termina, solo para verlas: no hay declaración, ni id, ni estado, y el mes no se
 * bloquea. Preparar de verdad exige el mes cerrado.
 */
export interface VistaPreviaDeDeclaracionDto {
  vistaPrevia: true;
  mes: string;
  trabajadores: number;
  base: string | null;
  laboral: string | null;
  patronal: string | null;
  irtra: string | null;
  intecap: string | null;
  total: string | null;
  altas: number;
  bajas: number;
  avisos: AvisoDeDeclaracion[];
}

/** El pago del ISR retenido de un mes. */
export interface PagoDeIsrDto {
  id: string;
  mes: string;
  monto: string | null;
  fecha: string;
  movimientoId: string | null;
  cifrasOcultas: boolean;
  estado: EstadoDelPagoDeIsr;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDeDeclaracion[];
}

/** El ISR retenido de un mes y, si ya se pagó, su pago. */
export interface IsrDelMesDto {
  mes: string;
  retenido: string | null;
  cifrasOcultas: boolean;
  pago: PagoDeIsrDto | null;
  /** `isr_retenido_con_diferencia` si lo pagado ya no es lo retenido. */
  avisos: AvisoDeDeclaracion[];
}

const texto = (centavos: number, vista: VistaDeMontos): string | null =>
  vista.verMontos ? deCentavos(centavos) : null;

/**
 * El único lugar donde se decide qué dinero de una declaración ve cada quien: sin `montos.ver`, sale en `null`. Con el
 * resumen del mes lleva las altas, las bajas y los avisos de revisión.
 */
export function proyectarDeclaracion(
  declaracion: DeclaracionDeIgss,
  datos: { vista: VistaDeMontos; resumen: ResumenDelMes | null },
): DeclaracionDto {
  const { vista, resumen } = datos;
  const { baseCentavos, laboralCentavos, patronalCentavos, irtraCentavos, intecapCentavos, totalCentavos, ...resto } =
    declaracion;
  return {
    ...resto,
    cifrasOcultas: false,
    base: texto(baseCentavos, vista),
    laboral: texto(laboralCentavos, vista),
    patronal: texto(patronalCentavos, vista),
    irtra: texto(irtraCentavos, vista),
    intecap: texto(intecapCentavos, vista),
    total: texto(totalCentavos, vista),
    altas: resumen?.altas ?? null,
    bajas: resumen?.bajas ?? null,
    avisos: resumen ? avisosDelResumen(resumen) : [],
  };
}

/** Las cifras del mes en curso, con el mismo cuidado de los montos que la declaración. */
export function proyectarVistaPrevia(
  mes: string,
  datos: { vista: VistaDeMontos; resumen: ResumenDelMes },
): VistaPreviaDeDeclaracionDto {
  const { vista, resumen } = datos;
  return {
    vistaPrevia: true,
    mes,
    trabajadores: resumen.trabajadores,
    base: texto(resumen.baseCentavos, vista),
    laboral: texto(resumen.laboralCentavos, vista),
    patronal: texto(resumen.patronalCentavos, vista),
    irtra: texto(resumen.irtraCentavos, vista),
    intecap: texto(resumen.intecapCentavos, vista),
    total: texto(totalDeCuotas(resumen), vista),
    altas: resumen.altas,
    bajas: resumen.bajas,
    avisos: avisosDelResumen(resumen),
  };
}

export function proyectarPagoDeIsr(
  pago: PagoDeIsrRetenido,
  datos: { vista: VistaDeMontos; avisos?: AvisoDeDeclaracion[] },
): PagoDeIsrDto {
  const { montoCentavos, ...resto } = pago;
  const monto = texto(montoCentavos, datos.vista);
  return { ...resto, monto, cifrasOcultas: false, avisos: datos.avisos ?? [] };
}
