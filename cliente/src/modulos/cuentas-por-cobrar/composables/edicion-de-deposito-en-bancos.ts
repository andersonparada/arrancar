import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ConfirmacionDeDeposito, NotaDeBancosCandidata } from '../servicios/tipos-de-caja';

/** Con la cuenta se registra la nota de crédito; con la nota se liga una que ya existe en Bancos. */
export type ModoDeConfirmacion = 'nueva' | 'existente';

/** Lo que se escribe al confirmar un depósito con Bancos. Vacío en la fecha significa hoy. */
export interface EdicionDeDepositoEnBancos {
  modo: ModoDeConfirmacion;
  cuentaBancariaId: string | null;
  fecha: string;
  referencia: string;
  movimientoDeBancoId: string | null;
}

export const edicionInicialDeDepositoEnBancos = (): EdicionDeDepositoEnBancos => ({
  modo: 'nueva',
  cuentaBancariaId: null,
  fecha: '',
  referencia: '',
  movimientoDeBancoId: null,
});

/** Lo que falta elegir, por campo (el servidor repite estas reglas). */
export function erroresDelDepositoEnBancos(edicion: EdicionDeDepositoEnBancos): Record<string, string> {
  if (edicion.modo === 'nueva') {
    return edicion.cuentaBancariaId === null ? { cuentaBancariaId: 'Elija la cuenta donde se depositó.' } : {};
  }
  return edicion.movimientoDeBancoId === null ? { movimientoDeBancoId: 'Elija la nota de Bancos del depósito.' } : {};
}

/** La solicitud al servidor: o la cuenta (con su fecha y boleta) o la nota que ya existe; nunca las dos. */
export function solicitudDelDepositoEnBancos(edicion: EdicionDeDepositoEnBancos): ConfirmacionDeDeposito {
  if (edicion.modo === 'existente') return { movimientoDeBancoId: edicion.movimientoDeBancoId ?? '' };
  const fecha = textoONulo(edicion.fecha);
  const referencia = textoONulo(edicion.referencia);
  return {
    cuentaBancariaId: edicion.cuentaBancariaId ?? '',
    ...(fecha !== null && { fecha }),
    ...(referencia !== null && { referencia }),
  };
}

/** Las notas candidatas como opciones de un selector, la más nueva primero (así llegan del servidor). */
export function opcionesDeNotas(notas: readonly NotaDeBancosCandidata[]): { valor: string | null; texto: string }[] {
  const opciones = notas.map((nota) => ({
    valor: nota.id as string | null,
    texto: [
      formatearFecha(nota.fecha),
      nota.cuentaBancaria,
      formatearMonto(nota.monto),
      nota.referencia ?? nota.beneficiario,
    ]
      .filter(Boolean)
      .join(' · '),
  }));
  return [{ valor: null, texto: 'Elija una nota' }, ...opciones];
}
