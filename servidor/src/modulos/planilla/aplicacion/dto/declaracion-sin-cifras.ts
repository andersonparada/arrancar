import type { AvisoDeDeclaracion } from '../../dominio/declaraciones/avisos-de-declaracion.js';
import { avisoDeAlcanceParcial, sinConteos } from '../../dominio/declaraciones/avisos-de-declaracion.js';
import type { DeclaracionDto, IsrDelMesDto, PagoDeIsrDto } from './declaracion.dto.js';

/**
 * Lo que ve de la declaración y del ISR quien no ve la empresa entera (PL-10d): mes, estado, número, fechas y si está
 * pagada; ni dinero, ni conteos, ni textos libres. Conserva los avisos, sin números, y suma la nota que lo explica.
 */
const avisosSinNumeros = (avisos: AvisoDeDeclaracion[]): AvisoDeDeclaracion[] => [
  ...avisos.map(sinConteos),
  avisoDeAlcanceParcial(),
];

const SIN_LA_CUOTA_MINIMA = {
  ajusteEstimado: null,
  ajusteMaximo: null,
  ajuste: null,
  totalDeLaBoleta: null,
  recargos: null,
  recargosPagados: null,
  totalPagado: null,
  redondeoAFavor: null,
  motivoDelAjuste: null,
} as const;

export function declaracionSinCifras(ficha: DeclaracionDto): DeclaracionDto {
  return {
    ...ficha,
    cifrasOcultas: true,
    trabajadores: null,
    base: null,
    laboral: null,
    patronal: null,
    irtra: null,
    intecap: null,
    total: null,
    ...SIN_LA_CUOTA_MINIMA,
    altas: null,
    bajas: null,
    pagoMovimientoId: null,
    observaciones: null,
    motivoDeAnulacion: null,
    avisos: avisosSinNumeros(ficha.avisos),
  };
}

export function pagoDeIsrSinCifras(pago: PagoDeIsrDto): PagoDeIsrDto {
  return { ...pago, cifrasOcultas: true, monto: null, movimientoId: null, motivoDeAnulacion: null };
}

export function isrDelMesSinCifras(isr: IsrDelMesDto): IsrDelMesDto {
  return {
    ...isr,
    cifrasOcultas: true,
    retenido: null,
    pago: isr.pago ? pagoDeIsrSinCifras(isr.pago) : null,
    avisos: avisosSinNumeros(isr.avisos),
  };
}
