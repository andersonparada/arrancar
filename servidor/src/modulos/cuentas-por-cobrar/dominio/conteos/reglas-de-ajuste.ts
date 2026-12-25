import { diferenciaDe, type ConteoDeValores } from './conteo.js';
import {
  AjusteDeConteoInvalido,
  ConteoSinDiferencia,
  SaldoInicialNoDisponible,
  SobranteConEsperadoNegativo,
} from './errores-de-conteos.js';
import type { DestinoDelFaltante, TipoDeAjusteDeConteo } from './tipos-de-ajuste.js';

/** Cómo explica quien ajusta la diferencia. El monto no lo escribe: sale del conteo. */
export interface ExplicacionDeLaDiferencia {
  tipo: TipoDeAjusteDeConteo;
  destinoDelFaltante?: DestinoDelFaltante | undefined;
  /** Solo con `sobrante`: qué parte de la diferencia la puso el dueño; el resto es sobrante. */
  delDuenoCentavos?: number | undefined;
}

export interface ParteDelAjuste {
  tipo: TipoDeAjusteDeConteo;
  montoCentavos: number;
  destinoDelFaltante: DestinoDelFaltante | null;
}

function parteDelFaltante(diferencia: number, explicacion: ExplicacionDeLaDiferencia): ParteDelAjuste[] {
  const { tipo, destinoDelFaltante, delDuenoCentavos } = explicacion;
  if (tipo !== 'faltante' || delDuenoCentavos !== undefined) {
    throw new AjusteDeConteoInvalido('tipo', 'Falta dinero: se anota como faltante.');
  }
  if (!destinoDelFaltante) throw new AjusteDeConteoInvalido('destinoDelFaltante', 'Diga a dónde va el faltante.');
  return [{ tipo, montoCentavos: -diferencia, destinoDelFaltante }];
}

function partesAFavor(diferencia: number, explicacion: ExplicacionDeLaDiferencia): ParteDelAjuste[] {
  const { tipo, destinoDelFaltante, delDuenoCentavos } = explicacion;
  if (tipo === 'faltante' || destinoDelFaltante !== undefined) {
    throw new AjusteDeConteoInvalido('tipo', 'Sobra dinero: no es un faltante.');
  }
  const parte = (de: TipoDeAjusteDeConteo, montoCentavos: number) => ({
    ...{ tipo: de, montoCentavos, destinoDelFaltante: null },
  });
  if (delDuenoCentavos === undefined) return [parte(tipo, diferencia)];
  if (tipo !== 'sobrante' || delDuenoCentavos <= 0 || delDuenoCentavos >= diferencia) {
    const mensaje = 'Con un sobrante, lo del dueño es una parte de la diferencia; si es todo, elija dinero del dueño.';
    throw new AjusteDeConteoInvalido('delDueno', mensaje);
  }
  return [parte('dinero_del_dueno', delDuenoCentavos), parte('sobrante', diferencia - delDuenoCentavos)];
}

/**
 * Las filas del ajuste: su suma es la diferencia exacta. Si se esperaba menos que cero, lo que falta para llegar a cero
 * no es un ingreso: un sobrante no pasa de lo contado.
 * @throws ConteoSinDiferencia, AjusteDeConteoInvalido, SobranteConEsperadoNegativo
 */
export function partesDelAjuste(conteo: ConteoDeValores, explicacion: ExplicacionDeLaDiferencia): ParteDelAjuste[] {
  const diferencia = diferenciaDe(conteo);
  if (diferencia === 0) throw new ConteoSinDiferencia();
  if (diferencia < 0) return parteDelFaltante(diferencia, explicacion);
  const partes = partesAFavor(diferencia, explicacion);
  const sobrante = partes.find((parte) => parte.tipo === 'sobrante');
  if (sobrante && sobrante.montoCentavos > conteo.contadoCentavos) throw new SobranteConEsperadoNegativo();
  return partes;
}

export interface AntecedentesDelSaldoInicial {
  hayAjusteVigente: boolean;
  huboSaldoInicialAnulado: boolean;
  fechaDelPrimerConteo: string;
  mesDelPrimeroCerrado: boolean;
  /** Si el conteo que se ajusta es el primero de su mes. */
  esElPrimeroDeSuMes: boolean;
}

/**
 * El saldo inicial vale, sin otro ajuste vigente, en un conteo del día del primero, para reemplazar uno anulado o, si el
 * mes del primer conteo ya se cerró, en el primer conteo de un mes abierto.
 * @throws SaldoInicialNoDisponible
 */
export function exigirSaldoInicialPosible(fechaDelConteo: string, antecedentes: AntecedentesDelSaldoInicial): void {
  const { hayAjusteVigente, huboSaldoInicialAnulado, fechaDelPrimerConteo } = antecedentes;
  if (hayAjusteVigente) throw new SaldoInicialNoDisponible();
  if (huboSaldoInicialAnulado || fechaDelConteo === fechaDelPrimerConteo) return;
  if (antecedentes.mesDelPrimeroCerrado && antecedentes.esElPrimeroDeSuMes) return;
  throw new SaldoInicialNoDisponible();
}
