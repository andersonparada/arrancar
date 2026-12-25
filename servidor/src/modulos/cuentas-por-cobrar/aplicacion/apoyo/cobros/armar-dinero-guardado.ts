import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  ConceptoDelDinero,
  DineroGuardado,
  MedioGuardado,
  SaldosDelDinero,
} from '../../puertos/puerto-del-dinero-guardado.js';
import type { DepositoPorRevisar } from '../../puertos/puertos-del-efectivo-directo.js';

export interface SaldosGuardadosDto {
  efectivo: string;
  cheques: string;
}

/** El dinero guardado del período: saldo anterior más lo que entró y salió (con signo) es el saldo final. */
export interface DineroGuardadoDto {
  saldoAnterior: SaldosGuardadosDto;
  movimientos: Array<{ concepto: ConceptoDelDinero; medio: MedioGuardado; monto: string }>;
  saldoFinal: SaldosGuardadosDto;
}

export interface DepositoPorRevisarDto extends Omit<
  DepositoPorRevisar,
  | 'totalCentavos'
  | 'depositadoCentavos'
  | 'excesoCentavos'
  | 'sobreElTopeCentavos'
  | 'anteriorCentavos'
  | 'depositadoAnteriorCentavos'
> {
  total: string;
  depositado: string;
  exceso: string;
  sobreElTope: string;
  totalAnterior: string | null;
  depositadoAnterior: string | null;
}

const saldosDto = ({ efectivoCentavos, chequesCentavos }: SaldosDelDinero): SaldosGuardadosDto => ({
  efectivo: deCentavos(efectivoCentavos),
  cheques: deCentavos(chequesCentavos),
});

const diaAnterior = (fecha: string): string =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

const AVISO_SIN_SALIDAS =
  'Aquí no se resta lo que ya se gastó o se llevó al banco sin anotarlo como depósito: todavía no hay dónde anotarlo.';

/** Los decide el saldo único, no el auxiliar de recibos: las ventas de contado también guardan dinero. */
const avisosDelDinero = ({ efectivoCentavos }: SaldosDelDinero): string[] => [
  ...(efectivoCentavos < 0
    ? [`Se devolvió Q ${deCentavos(-efectivoCentavos)} más de lo que había guardado: cuente el dinero guardado.`]
    : []),
  AVISO_SIN_SALIDAS,
];

/** El dinero guardado del período, su total a la fecha final (efectivo más cheques) y lo que hay que avisar. */
export async function leerElDineroGuardado(dinero: DineroGuardado, rango: { desde: string; hasta: string }) {
  const antes = await dinero.saldosAl(diaAnterior(rango.desde));
  const renglones = await dinero.porConcepto(rango);
  const final = await dinero.saldosAl(rango.hasta);
  const dineroGuardado: DineroGuardadoDto = {
    saldoAnterior: saldosDto(antes),
    movimientos: renglones.map(({ concepto, medio, centavos }) => ({ concepto, medio, monto: deCentavos(centavos) })),
    saldoFinal: saldosDto(final),
  };
  const valoresPorDepositar = deCentavos(final.efectivoCentavos + final.chequesCentavos);
  return { dineroGuardado, valoresPorDepositar, avisos: avisosDelDinero(final) };
}

export const depositoPorRevisarDto = ({
  totalCentavos,
  excesoCentavos,
  sobreElTopeCentavos,
  anteriorCentavos,
  depositadoCentavos,
  depositadoAnteriorCentavos,
  ...fila
}: DepositoPorRevisar): DepositoPorRevisarDto => ({
  ...fila,
  total: deCentavos(totalCentavos),
  exceso: deCentavos(excesoCentavos),
  sobreElTope: deCentavos(sobreElTopeCentavos),
  depositado: deCentavos(depositadoCentavos),
  totalAnterior: anteriorCentavos === null ? null : deCentavos(anteriorCentavos),
  depositadoAnterior: depositadoAnteriorCentavos === null ? null : deCentavos(depositadoAnteriorCentavos),
});
