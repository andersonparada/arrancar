import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CategoriaEnTransito, SaldoDeCuenta } from '../../servicios/saldos-por-cuenta.api';
import { disponibleDeCredito, esTarjeta, rotuloDeSaldo, saldoPorPagar } from '../cuentas-bancarias/tarjeta-de-credito';
import { textoDeMes } from '../comunes/mes-de-conciliacion';

export const TEXTO_FONDOS_INSUFICIENTES = 'Fondos insuficientes para los posfechados';

export const ETIQUETA_DE_CATEGORIA: Record<CategoriaEnTransito, string> = {
  cheque_en_circulacion: 'Cheque en circulación',
  deposito_en_transito: 'Depósito en tránsito',
  debito_en_transito: 'Débito en tránsito',
  error_del_banco: 'Error del banco',
};

/** Qué decir de la última conciliación de una cuenta, y si hay que llamar la atención. */
export function estadoDeConciliacion(cuenta: Pick<SaldoDeCuenta, 'ultimaConciliacion' | 'atrasada'>): {
  texto: string;
  atrasada: boolean;
} {
  const mes = textoDeMes(cuenta.ultimaConciliacion);
  return { texto: mes ? `Conciliada hasta ${mes}` : 'Sin conciliar', atrasada: cuenta.atrasada };
}

/** Banco y número, para identificar la cuenta bajo su nombre. */
export const detalleDeCuenta = (cuenta: Pick<SaldoDeCuenta, 'bancoNombre' | 'numero'>): string =>
  [cuenta.bancoNombre, cuenta.numero].filter(Boolean).join(' · ');

/** Una cifra de la cuenta para mostrar: su rótulo, el monto sin formato y si es la que se destaca o la que alerta. */
export interface CifraDeCuenta {
  etiqueta: string;
  monto: string;
  destacada?: boolean;
  alerta?: boolean;
}

/**
 * Las tres cifras de arriba de cada cuenta. En una tarjeta de crédito (un pasivo) son lo que se debe, el límite y lo que
 * queda del límite; nunca «cheques posfechados». En las demás, saldo en libros, posfechados y disponible.
 */
export function cifrasDeLaCuenta(cuenta: SaldoDeCuenta): CifraDeCuenta[] {
  if (!esTarjeta(cuenta)) {
    return [
      { etiqueta: 'Saldo en libros', monto: cuenta.saldoEnLibros, destacada: true },
      { etiqueta: 'Cheques posfechados', monto: cuenta.chequesPosfechados },
      {
        etiqueta: 'Disponible después de posfechados',
        monto: cuenta.disponible,
        destacada: true,
        alerta: cuenta.fondosInsuficientes,
      },
    ];
  }
  const disponible = disponibleDeCredito({ limiteDeCredito: cuenta.limiteDeCredito, saldo: cuenta.saldoEnLibros });
  return [
    {
      etiqueta: rotuloDeSaldo(cuenta.tipo, cuenta.saldoEnLibros),
      monto: saldoPorPagar(cuenta.saldoEnLibros),
      destacada: true,
    },
    { etiqueta: 'Límite de crédito', monto: cuenta.limiteDeCredito ?? '—' },
    { etiqueta: 'Disponible de crédito', monto: disponible ?? '—', destacada: true, alerta: Number(disponible) < 0 },
  ];
}

/** El rótulo de la última línea de una cuenta: lo que debería mostrar el estado de cuenta del banco o del emisor. */
export const rotuloDeSaldoSegunBanco = (cuenta: Pick<SaldoDeCuenta, 'tipo'>): string =>
  esTarjeta(cuenta) ? 'Saldo por pagar que debería mostrar el emisor' : 'Saldo que debería mostrar el banco';

export const TEXTO_SIN_CONCILIAR_TODAVIA = 'Sin conciliar todavía';

/**
 * Lo que debería mostrar el estado de cuenta. Sin ninguna conciliación todo sigue en tránsito y la cifra no dice nada
 * (un cero parece un descuadre): se dice que falta conciliar.
 */
export function textoDelSaldoSegunBanco(
  cuenta: Pick<SaldoDeCuenta, 'tipo' | 'moneda' | 'saldoSegunBanco' | 'ultimaConciliacion'>,
): string {
  if (!cuenta.ultimaConciliacion) return TEXTO_SIN_CONCILIAR_TODAVIA;
  const saldo = esTarjeta(cuenta) ? saldoPorPagar(cuenta.saldoSegunBanco) : cuenta.saldoSegunBanco;
  return formatearMonto(saldo, cuenta.moneda);
}
