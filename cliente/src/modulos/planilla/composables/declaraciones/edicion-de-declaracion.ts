import type { DatosDePagoABanco, DatosDePresentacion } from '../../servicios/declaraciones.tipos';

/** Lo que se escribe al marcar la declaración como presentada en el IGSS. */
export interface EdicionDePresentacion {
  abierta: boolean;
  numeroDePlanillaIgss: string;
  fecha: string;
  observaciones: string;
}

/** Lo que se escribe al pagar la boleta del IGSS o el ISR a la SAT: de qué cuenta sale, cuándo y la boleta. */
export interface EdicionDePagoABanco {
  abierta: boolean;
  cuentaBancariaId: string;
  fecha: string;
  referencia: string;
}

export const presentacionCerrada = (): EdicionDePresentacion => ({
  abierta: false,
  numeroDePlanillaIgss: '',
  fecha: '',
  observaciones: '',
});

export const pagoABancoCerrado = (): EdicionDePagoABanco => ({
  abierta: false,
  cuentaBancariaId: '',
  fecha: '',
  referencia: '',
});

export function problemasDePresentacion(edicion: EdicionDePresentacion, hoy: string): Record<string, string> {
  const problemas: Record<string, string> = {};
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
  return problemas;
}

export function datosDePresentacion(edicion: EdicionDePresentacion): DatosDePresentacion {
  const observaciones = edicion.observaciones.trim();
  return {
    numeroDePlanillaIgss: edicion.numeroDePlanillaIgss.trim(),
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
    claveDeIdempotencia,
  };
}
