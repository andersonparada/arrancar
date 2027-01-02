import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { sumarMeses } from '../../../dominio/periodo-del-libro.js';
import type { FotoDelPeriodo } from '../../../dominio/periodos/foto-del-periodo.js';
import { nombreDelPeriodo } from '../../../dominio/periodos/nombre-del-periodo.js';
import type { RepositorioDePeriodos } from '../../puertos/puertos-de-periodos.js';
import type { PedidoDeRemanenteAnterior, SaldosDeInicioAnotados } from './remanentes-del-periodo.js';

const PRIMER_MES =
  '¿Le quedó saldo a favor del mes anterior? Cópielo de su última declaración. Si no le quedó, escriba 0.';

/** «Q1,074.57». */
const enQuetzales = (centavos: number): string => `Q${deCentavos(centavos).replace(/\B(?=(\d{3})+\.)/g, ',')}`;

/** « Según lo anotado, ese mes deja a su favor…», cada saldo por separado; vacío si no deja nada. */
function loQueDeja({ creditoCentavos, retencionesCentavos }: SaldosDeInicioAnotados): string {
  const saldos = [
    creditoCentavos > 0 && `${enQuetzales(creditoCentavos)} de crédito fiscal`,
    retencionesCentavos > 0 && `${enQuetzales(retencionesCentavos)} de retenciones de IVA`,
  ].filter(Boolean);
  return saldos.length ? ` Según lo anotado, ese mes deja a su favor ${saldos.join(' y ')}.` : '';
}

/** El mes previo nunca se declaró: con movimientos se dice lo que dejaría; sin nada antes, se pregunta. */
async function avisoSinDeclarar(periodos: RepositorioDePeriodos, pedido: PedidoDeRemanenteAnterior): Promise<string> {
  const previo = nombreDelPeriodo(sumarMeses(pedido.periodo, -1));
  const actual = nombreDelPeriodo(pedido.periodo);
  const anotado = (await pedido.loAnotadoDelMesPrevio?.()) ?? null;
  if (anotado !== null) {
    return `Falta declarar ${previo}.${loQueDeja(anotado)} Márquelo como declarado o escriba el saldo de su formulario al declarar ${actual}.`;
  }
  if (!(await periodos.hayDeclaracionesAntesDe(pedido.periodo))) return PRIMER_MES;
  return `Falta declarar ${previo}; escriba el saldo del formulario o declare ese mes.`;
}

/** Por qué no hay cierre del mes previo con qué empezar, y qué hacer. */
export async function avisoDeSaldoFaltante(
  periodos: RepositorioDePeriodos,
  pedido: PedidoDeRemanenteAnterior,
  previa: FotoDelPeriodo | null,
): Promise<string> {
  if (!previa) return avisoSinDeclarar(periodos, pedido);
  const previo = nombreDelPeriodo(sumarMeses(pedido.periodo, -1));
  const formularioPrevio = (previa.remanentes ?? previa.saldosIniciales)?.formulario;
  if (formularioPrevio && formularioPrevio !== pedido.formulario) {
    return `${previo} se declaró con otro formulario: los saldos no se trasladan solos. Escriba el saldo del formulario y consulte a su contador.`;
  }
  const falta = previa.ventas ? 'sin el saldo del mes anterior' : 'sin ventas';
  return `${previo} se declaró ${falta} y no se puede calcular con qué saldo cerró; escriba el saldo del formulario presentado.`;
}
