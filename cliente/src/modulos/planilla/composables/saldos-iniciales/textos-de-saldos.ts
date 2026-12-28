import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { SaldoInicial } from '../../servicios/saldos-iniciales.api';
import { normalizarTexto } from '@/modulos/core/utilidades/busqueda-de-opciones';

export const MENSAJE_DE_CORREGIR =
  'Los montos que escribió reemplazan a los cargados. El cambio queda en la auditoría con lo que había antes.';

const CAMPOS_DE_PROVISION = [
  'provisionAguinaldo',
  'provisionBono14',
  'provisionVacaciones',
  'provisionIndemnizacion',
] as const;

/** La suma de las cuatro provisiones al corte, con dos decimales exactos (se suma en centavos). */
export function totalDeProvisiones(saldo: SaldoInicial): string {
  const centavos = CAMPOS_DE_PROVISION.reduce((suma, campo) => suma + Math.round(Number(saldo[campo]) * 100), 0);
  return (centavos / 100).toFixed(2);
}

const gozadasPorAdelantado = ({ diasGozadosACuenta }: SaldoInicial): DetalleDeRegistro[] =>
  Number(diasGozadosACuenta ?? 0) > 0
    ? [{ etiqueta: 'Gozadas por adelantado', valor: `${Number(diasGozadosACuenta)} días` }]
    : [];

/** Lo que muestra la tarjeta de una persona: el corte, los días de vacaciones y lo reservado. */
export function detallesDeSaldo(saldo: SaldoInicial): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Saldo al', valor: formatearFecha(saldo.fechaDeCorte) },
    { etiqueta: 'Relación desde', valor: formatearFecha(saldo.fechaDeInicioDeLaRelacion) },
    { etiqueta: 'Vacaciones pendientes', valor: `${Number(saldo.diasDeVacacionesPendientes)} días` },
    ...gozadasPorAdelantado(saldo),
    { etiqueta: 'Provisiones', valor: formatearMonto(totalDeProvisiones(saldo)) },
    { etiqueta: 'ISR retenido en el año', valor: formatearMonto(saldo.isrRetenidoEnElAnio) },
  ];
}

/** Lo que se le explica a quien va a eliminar el saldo de una persona. */
export const mensajeDeEliminar = (saldo: SaldoInicial): string =>
  `Se quita el saldo inicial de ${saldo.trabajadorNombre} (${saldo.trabajadorCodigo}). Sus montos dejan de contar para el aguinaldo, el Bono 14, las vacaciones y el finiquito. Podrá cargarlo otra vez mientras la carga inicial siga abierta.`;

/** Las personas cuyo nombre o código contiene lo escrito, sin distinguir mayúsculas ni tildes. */
export function filtrarSaldos(saldos: SaldoInicial[], busqueda: string): SaldoInicial[] {
  const buscado = normalizarTexto(busqueda.trim());
  if (!buscado) return saldos;
  return saldos.filter((saldo) =>
    normalizarTexto(`${saldo.trabajadorNombre} ${saldo.trabajadorCodigo}`).includes(buscado),
  );
}

/** «3 personas con saldo cargado» para la tarjeta del estado. */
export const resumenDeLaCarga = (cantidad: number): string =>
  cantidad === 1 ? '1 persona con saldo cargado' : `${cantidad} personas con saldo cargado`;
