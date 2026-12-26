import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { DatosDePagoABanco, DatosDePresentacion } from '../../servicios/declaraciones.tipos';

/** Lo que se escribe al marcar la declaración como presentada en el IGSS. */
export interface EdicionDePresentacion {
  abierta: boolean;
  numeroDePlanillaIgss: string;
  fecha: string;
  observaciones: string;
  /** El total de la boleta del portal del IGSS. */
  totalDeLaBoleta: string;
  recargos: string;
  motivoDelAjuste: string;
}

/** Lo que se escribe al pagar la boleta del IGSS o el ISR a la SAT: de qué cuenta sale, cuándo y la boleta. */
export interface EdicionDePagoABanco {
  abierta: boolean;
  cuentaBancariaId: string;
  fecha: string;
  referencia: string;
  /** Solo en la boleta del IGSS; vacío en el ISR. */
  recargos: string;
  /** Solo si los recargos no son los de la boleta presentada. */
  motivoDeLosRecargos: string;
}

export const presentacionCerrada = (): EdicionDePresentacion => ({
  abierta: false,
  numeroDePlanillaIgss: '',
  fecha: '',
  observaciones: '',
  totalDeLaBoleta: '',
  recargos: '',
  motivoDelAjuste: '',
});

export const pagoABancoCerrado = (): EdicionDePagoABanco => ({
  abierta: false,
  cuentaBancariaId: '',
  fecha: '',
  referencia: '',
  recargos: '',
  motivoDeLosRecargos: '',
});

/** Un monto escrito en una boleta: cero o positivo, con hasta dos decimales. */
const montoValido = (texto: string): boolean => {
  const centavos = aCentavos(texto);
  return centavos !== null && centavos >= 0;
};

const montoNormalizado = (texto: string): string => centavosATexto(aCentavos(texto) ?? 0);

function problemasDeLaBoleta(edicion: EdicionDePresentacion): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!montoValido(edicion.totalDeLaBoleta)) {
    problemas.totalDeLaBoleta = 'Copie el total de la boleta del portal del IGSS.';
  }
  if (edicion.recargos.trim() && !montoValido(edicion.recargos)) problemas.recargos = 'Monto inválido.';
  return problemas;
}

export function problemasDePresentacion(edicion: EdicionDePresentacion, hoy: string): Record<string, string> {
  const problemas = problemasDeLaBoleta(edicion);
  const largo = edicion.numeroDePlanillaIgss.trim().length;
  if (largo < 3 || largo > 30) {
    problemas.numeroDePlanillaIgss =
      'Escriba el número de la planilla que le dio el IGSS al presentarla, de 3 a 30 caracteres.';
  }
  if (edicion.fecha && edicion.fecha > hoy) problemas.fecha = 'La fecha de presentación no puede ser futura.';
  return problemas;
}

export function problemasDePagoABanco(edicion: EdicionDePagoABanco, hoy: string): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.cuentaBancariaId) problemas.cuentaBancariaId = 'Elija la cuenta de la que sale el dinero.';
  if (edicion.fecha && edicion.fecha > hoy) problemas.fecha = 'La fecha del pago no puede ser futura.';
  if (edicion.recargos.trim() && !montoValido(edicion.recargos)) problemas.recargos = 'Monto inválido.';
  return problemas;
}

export function datosDePresentacion(edicion: EdicionDePresentacion): DatosDePresentacion {
  const observaciones = edicion.observaciones.trim();
  const motivo = edicion.motivoDelAjuste.trim();
  return {
    numeroDePlanillaIgss: edicion.numeroDePlanillaIgss.trim(),
    totalDeLaBoleta: montoNormalizado(edicion.totalDeLaBoleta),
    ...(edicion.recargos.trim() ? { recargos: montoNormalizado(edicion.recargos) } : {}),
    ...(motivo ? { motivoDelAjuste: motivo } : {}),
    ...(edicion.fecha ? { fecha: edicion.fecha } : {}),
    ...(observaciones ? { observaciones } : {}),
  };
}

export function datosDePagoABanco(edicion: EdicionDePagoABanco, claveDeIdempotencia: string): DatosDePagoABanco {
  const referencia = edicion.referencia.trim();
  return {
    cuentaBancariaId: edicion.cuentaBancariaId,
    ...(edicion.fecha ? { fecha: edicion.fecha } : {}),
    ...(referencia ? { referencia } : {}),
    ...(edicion.recargos.trim() ? { recargos: montoNormalizado(edicion.recargos) } : {}),
    claveDeIdempotencia,
  };
}

/**
 * El pago de la boleta del IGSS manda siempre los recargos, y vacío es cero, como el monto que se muestra: si se
 * omitieran, el servidor cobraría los de la presentación.
 */
export function datosDePagoDeLaBoleta(edicion: EdicionDePagoABanco, claveDeIdempotencia: string): DatosDePagoABanco {
  const motivo = edicion.motivoDeLosRecargos.trim();
  return {
    ...datosDePagoABanco(edicion, claveDeIdempotencia),
    recargos: montoNormalizado(edicion.recargos),
    ...(motivo ? { motivoDeLosRecargos: motivo } : {}),
  };
}

/** Si lo escrito no es lo que traía la boleta presentada: entonces el pago pide motivo. Vacío es cero. */
export const cambianLosRecargos = (presentados: string | null, escritos: string): boolean =>
  montoValido(escritos.trim() || '0') && aCentavos(escritos.trim() || '0') !== aCentavos(presentados ?? '0');

export function problemaDeLosRecargos(
  presentados: string | null,
  edicion: EdicionDePagoABanco,
): Record<string, string> {
  if (!cambianLosRecargos(presentados, edicion.recargos) || edicion.motivoDeLosRecargos.trim().length >= 3) return {};
  return { motivoDeLosRecargos: 'Escriba por qué los recargos no son los de la boleta presentada.' };
}
