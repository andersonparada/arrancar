import { aCentavos, deCentavos } from '../dominio/centavos.js';
import { finDelMesDe } from '../dominio/conciliacion.js';
import { TIPO_TARJETA } from '../dominio/datos-de-tarjeta.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import type {
  CategoriaEnTransito,
  ReporteDeSaldosPorCuentaDto,
  SaldoDeCuentaDto,
  TotalDeSaldosDto,
  TotalEnTransitoDto,
  TotalesDeUnaMonedaDto,
} from './dto/saldos-por-cuenta.dto.js';
import type { LecturaDeCuenta, LecturaDeSaldos, SumaEnTransito } from './puertos/consultas-de-saldos-por-cuenta.js';

export const NOTA_DE_SALDOS_POR_CUENTA =
  'El disponible no incluye fondos retenidos por el banco (depósitos de cheques de otros bancos aún en reserva) ni el sobregiro autorizado.';

/** Lo que cada categoría resta o suma al saldo en libros: con este signo el monto de cheques y débitos queda positivo. */
const SIGNO_DE_LA_CATEGORIA: Record<CategoriaEnTransito, 1 | -1> = {
  cheque_en_circulacion: -1,
  deposito_en_transito: 1,
  debito_en_transito: -1,
  error_del_banco: 1,
};

function totalDe(sumas: readonly SumaEnTransito[], categoria: CategoriaEnTransito): TotalEnTransitoDto {
  const suma = sumas.find((s) => s.categoria === categoria);
  const efecto = suma ? aCentavos(suma.efecto) : 0;
  return { cantidad: suma?.cantidad ?? 0, monto: deCentavos(efecto * SIGNO_DE_LA_CATEGORIA[categoria]) };
}

const totalesEnTransito = (sumas: readonly SumaEnTransito[]) => ({
  chequesEnCirculacion: totalDe(sumas, 'cheque_en_circulacion'),
  depositosEnTransito: totalDe(sumas, 'deposito_en_transito'),
  debitosEnTransito: totalDe(sumas, 'debito_en_transito'),
  erroresDelBanco: totalDe(sumas, 'error_del_banco'),
});

/**
 * Tiene movimientos del día a día en meses completos anteriores a la fecha y su última conciliación autorizada no llega al fin del
 * mes inmediato anterior.
 */
export function estaAtrasada(cuenta: LecturaDeCuenta, finDelMesAnterior: string): boolean {
  if (cuenta.movimientosAnteriores === 0) return false;
  if (!cuenta.ultimaConciliacion) return true;
  return finDelMesDe(cuenta.ultimaConciliacion) < finDelMesAnterior;
}

/** Una tarjeta de crédito dispone de lo que le queda del límite (sin límite, nada); las demás, libros menos posfechados. */
function disponibleDe(cuenta: LecturaDeCuenta, disponibleComun: number): number {
  if (cuenta.tipo !== TIPO_TARJETA) return disponibleComun;
  return cuenta.limiteDeCredito === null ? 0 : aCentavos(cuenta.limiteDeCredito) + aCentavos(cuenta.libros);
}

function saldosDeLaCuenta(cuenta: LecturaDeCuenta, lectura: LecturaDeSaldos, finDelMesAnterior: string) {
  const sumas = lectura.sumas.filter((s) => s.cuentaBancariaId === cuenta.cuentaBancariaId);
  const libros = aCentavos(cuenta.libros);
  const posfechados = aCentavos(cuenta.posfechados);
  const efectoEnTransito = sumas.reduce((total, s) => total + aCentavos(s.efecto), 0);
  const disponible = disponibleDe(cuenta, libros - posfechados);
  return {
    sumas,
    libros,
    posfechados,
    disponible,
    saldoSegunBanco: libros - efectoEnTransito,
    atrasada: estaAtrasada(cuenta, finDelMesAnterior),
  };
}

const datosDeLaCuenta = (cuenta: LecturaDeCuenta) => ({
  cuentaBancariaId: cuenta.cuentaBancariaId,
  cuentaBancariaNombre: cuenta.nombre,
  bancoNombre: cuenta.bancoNombre,
  numero: cuenta.numero,
  moneda: cuenta.moneda,
  activo: cuenta.activo,
  tipo: cuenta.tipo,
  limiteDeCredito: cuenta.limiteDeCredito,
});

/** El saldo de una cuenta a la fecha: sus libros, lo comprometido, el disponible y lo que el banco aún no ha visto. */
export function armarSaldoDeCuenta(
  cuenta: LecturaDeCuenta,
  lectura: LecturaDeSaldos,
  finDelMesAnterior: string,
): SaldoDeCuentaDto {
  const calculo = saldosDeLaCuenta(cuenta, lectura, finDelMesAnterior);
  return {
    ...datosDeLaCuenta(cuenta),
    saldoEnLibros: deCentavos(calculo.libros),
    chequesPosfechados: deCentavos(calculo.posfechados),
    disponible: deCentavos(calculo.disponible),
    fondosInsuficientes: calculo.posfechados > 0 && calculo.disponible < 0,
    ...totalesEnTransito(calculo.sumas),
    saldoSegunBanco: deCentavos(calculo.saldoSegunBanco),
    ultimaConciliacion: cuenta.ultimaConciliacion,
    atrasada: calculo.atrasada,
    partidas: lectura.partidas.filter((p) => p.cuentaBancariaId === cuenta.cuentaBancariaId),
  };
}

/** Una cuenta inactiva sin saldo, sin partidas y sin posfechados no aporta nada al reporte. */
const aportaAlReporte = (cuenta: SaldoDeCuentaDto): boolean =>
  cuenta.activo ||
  aCentavos(cuenta.saldoEnLibros) !== 0 ||
  aCentavos(cuenta.chequesPosfechados) !== 0 ||
  cuenta.partidas.length > 0;

/** Suma un lado: con el signo -1 las cuentas negativas quedan en valor absoluto (el sobregiro). Los posfechados no cambian. */
function sumarLado(cuentas: readonly SaldoDeCuentaDto[], signo: 1 | -1): TotalDeSaldosDto {
  const suma = (valor: (c: SaldoDeCuentaDto) => string) => cuentas.reduce((total, c) => total + aCentavos(valor(c)), 0);
  return {
    cantidadDeCuentas: cuentas.length,
    saldoEnLibros: deCentavos(signo * suma((c) => c.saldoEnLibros)),
    chequesPosfechados: deCentavos(suma((c) => c.chequesPosfechados)),
    disponible: deCentavos(signo * suma((c) => c.disponible)),
  };
}

/** El saldo por pagar va en valor absoluto, pero lo que queda del límite de crédito no cambia de signo. */
function sumarTarjetas(cuentas: readonly SaldoDeCuentaDto[], signo: 1 | -1): TotalDeSaldosDto {
  const disponible = cuentas.reduce((total, c) => total + aCentavos(c.disponible), 0);
  return { ...sumarLado(cuentas, signo), disponible: deCentavos(disponible) };
}

const esTarjeta = (cuenta: SaldoDeCuentaDto): boolean => cuenta.tipo === TIPO_TARJETA;
const debe = (cuenta: SaldoDeCuentaDto): boolean => aCentavos(cuenta.saldoEnLibros) < 0;

/** Los totales sin compensar: bancos, sobregiros y las dos puntas de las tarjetas (lo que se debe y el saldo a favor). */
function totalesDeLasCuentas(cuentas: readonly SaldoDeCuentaDto[]) {
  const depositos = cuentas.filter((cuenta) => !esTarjeta(cuenta));
  const tarjetas = cuentas.filter(esTarjeta);
  const aFavor = (cuenta: SaldoDeCuentaDto) => aCentavos(cuenta.saldoEnLibros) > 0;
  return {
    bancos: sumarLado(
      depositos.filter((cuenta) => !debe(cuenta)),
      1,
    ),
    sobregiros: sumarLado(depositos.filter(debe), -1),
    tarjetas: sumarTarjetas(
      tarjetas.filter((cuenta) => !aFavor(cuenta)),
      -1,
    ),
    tarjetasConSaldoAFavor: sumarTarjetas(tarjetas.filter(aFavor), 1),
  };
}

/** Los totales de cada moneda que tiene cuentas (los quetzales siempre, aunque no haya ninguna), quetzales primero. */
function totalesPorMoneda(cuentas: readonly SaldoDeCuentaDto[]): TotalesDeUnaMonedaDto[] {
  const codigos = new Set([MONEDA_BASE, ...cuentas.map((cuenta) => cuenta.moneda)]);
  return [...codigos]
    .sort((a, b) => Number(b === MONEDA_BASE) - Number(a === MONEDA_BASE) || a.localeCompare(b))
    .map((moneda) => ({ moneda, ...totalesDeLasCuentas(cuentas.filter((cuenta) => cuenta.moneda === moneda)) }));
}

/**
 * El reporte a la fecha: cada cuenta y los totales **sin compensar**: Bancos (libros de cero o positivos), Sobregiros
 * bancarios (libros negativos, en valor absoluto) y las tarjetas de crédito aparte (lo que se debe y el saldo a favor):
 * una tarjeta con saldo por pagar es un pasivo financiero, no un sobregiro. Una cuenta sobregirada con posfechados
 * compromete más: su disponible en valor absoluto es el sobregiro más los posfechados. Nunca se suman monedas distintas:
 * los totales van por moneda (`porMoneda`) y los de nivel superior son los de quetzales.
 */
export function armarReporteDeSaldos(
  lectura: LecturaDeSaldos,
  contexto: { fecha: string; finDelMesAnterior: string },
): ReporteDeSaldosPorCuentaDto {
  const cuentas = lectura.cuentas
    .map((cuenta) => armarSaldoDeCuenta(cuenta, lectura, contexto.finDelMesAnterior))
    .filter(aportaAlReporte);
  const porMoneda = totalesPorMoneda(cuentas);
  const { bancos, sobregiros, tarjetas, tarjetasConSaldoAFavor } = porMoneda[0]!;
  const totales = { bancos, sobregiros, tarjetas, tarjetasConSaldoAFavor };
  return { fecha: contexto.fecha, cuentas, porMoneda, ...totales, nota: NOTA_DE_SALDOS_POR_CUENTA };
}
