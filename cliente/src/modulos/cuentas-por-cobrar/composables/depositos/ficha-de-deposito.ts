import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DepositoDeEfectivo } from '../../servicios/tipos-de-depositos';
import { NOMBRES_DE_ESTADO_DE_DEPOSITO } from '../../textos-de-depositos';

/** La diferencia entre lo depositado y los recibos, con su motivo, solo si la hubo. */
function detallesDeLaDiferencia(deposito: DepositoDeEfectivo): DetalleDeRegistro[] {
  if ((aCentavos(deposito.diferencia) ?? 0) === 0) return [];
  return [
    { etiqueta: 'Diferencia', valor: formatearMonto(deposito.diferencia) },
    { etiqueta: 'Motivo de la diferencia', valor: deposito.motivoDeDiferencia ?? '', largo: true },
  ];
}

/** Lo sin recibo y, si pasó de lo guardado o se anotó tarde, cuánto y por qué. */
function detallesDeLoSinRecibo(deposito: DepositoDeEfectivo): DetalleDeRegistro[] {
  const negativo = deposito.montoSinRecibo.startsWith('-');
  const campos = [
    negativo
      ? ['De estos recibos no se depositó', deposito.montoSinRecibo.slice(1)]
      : ['Dinero guardado sin recibo pendiente', deposito.montoSinRecibo],
    ['Depositado de más sobre lo guardado', deposito.excesoSobreLoGuardado],
    ['Anotado tarde sobre lo que había ese día', deposito.sobreElTopeDeHoy],
  ] as [string, string | undefined][];
  const detalles: DetalleDeRegistro[] = campos
    .filter(([, monto]) => monto !== undefined && /[1-9]/.test(monto))
    .map(([etiqueta, monto]) => ({ etiqueta, valor: formatearMonto(monto!) }));
  if (deposito.motivoDeExceso) {
    detalles.push({ etiqueta: 'Por qué pasa de lo guardado', valor: deposito.motivoDeExceso, largo: true });
  }
  return detalles;
}

/** Cuándo y por qué se anuló, solo si está anulado. */
function detallesDeLaAnulacion(deposito: DepositoDeEfectivo): DetalleDeRegistro[] {
  if (deposito.estado !== 'anulado') return [];
  return [
    { etiqueta: 'Anulado el', valor: formatearFecha(deposito.fechaDeAnulacion ?? deposito.fecha) },
    { etiqueta: 'Motivo de la anulación', valor: deposito.motivoDeAnulacion ?? '', largo: true },
  ];
}

/** Los datos de la ficha de un depósito: a qué cuenta fue el dinero, con la boleta, la diferencia y la anulación si las hay. */
export function detallesDeLaFichaDeDeposito(deposito: DepositoDeEfectivo): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Cuenta donde se depositó', valor: deposito.cuentaBancariaNombre },
    { etiqueta: 'Fecha', valor: formatearFecha(deposito.fecha) },
    { etiqueta: 'Estado', valor: NOMBRES_DE_ESTADO_DE_DEPOSITO[deposito.estado] },
    { etiqueta: 'Monto depositado', valor: formatearMonto(deposito.montoDepositado) },
    { etiqueta: 'Total de recibos y sin recibo', valor: formatearMonto(deposito.totalDeRecibos) },
  ];
  if (deposito.referencia) detalles.push({ etiqueta: 'Boleta o referencia', valor: deposito.referencia });
  detalles.push(
    ...detallesDeLoSinRecibo(deposito),
    ...detallesDeLaDiferencia(deposito),
    ...detallesDeLaAnulacion(deposito),
  );
  if (deposito.motivoDeCorreccion) {
    detalles.push({ etiqueta: 'Corrige a un depósito anterior', valor: deposito.motivoDeCorreccion, largo: true });
  }
  if (deposito.registradoPor) detalles.push({ etiqueta: 'Registrado por', valor: deposito.registradoPor });
  return detalles;
}

/** El renglón de la ficha del cobro que dice si el recibo ya está en el banco y en qué cuenta. */
export function detalleDeDepositoDelCobro(
  deposito: Pick<DepositoDeEfectivo, 'fecha' | 'cuentaBancariaNombre' | 'montoDepositado'> | null,
  porDepositar: boolean,
): DetalleDeRegistro | null {
  if (deposito) {
    return {
      etiqueta: 'Depósito',
      valor: `Incluido en el depósito del ${formatearFecha(deposito.fecha)} (${formatearMonto(deposito.montoDepositado)}) en ${deposito.cuentaBancariaNombre}`,
      largo: true,
    };
  }
  return porDepositar ? { etiqueta: 'Depósito', valor: 'Por depositar: el efectivo aún no está en el banco' } : null;
}
