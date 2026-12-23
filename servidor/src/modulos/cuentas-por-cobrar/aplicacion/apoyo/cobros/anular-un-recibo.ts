import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { CobroAnulado } from '../../../dominio/eventos-de-saldo.js';
import type { CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import type { SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import { DeshacerElCobro, type AnulacionDelCobro } from './deshacer-el-cobro.js';
import type { DependenciasDeDeshacerCobro } from './dependencias-de-anulacion.js';

export type PiezasParaAnularUnRecibo = DependenciasDeDeshacerCobro & { saldos: Pick<SaldosDeCobros, 'bloquear'> };

/**
 * Deshace un cobro y arma sus eventos: el `cobro_anulado` del recibo y los de los ajustes que se anularon con él. Quien
 * lo llama ya revisó que se pueda y publica los eventos al final.
 */
export async function deshacerYAvisar(
  piezas: DependenciasDeDeshacerCobro,
  operador: Operador,
  anulacion: AnulacionDelCobro,
): Promise<EventoDominio[]> {
  const deshacer = new DeshacerElCobro(piezas);
  const colgado = await deshacer.cargar(anulacion.cobro.id);
  const eventos = await deshacer.ejecutar(operador, anulacion, colgado);
  return [eventoDeCobroAnulado(operador, anulacion.cobro, anulacion.fecha), ...eventos];
}

/**
 * Como `deshacerYAvisar`, para quien solo tiene el id del recibo (ya bloqueado).
 * @throws RecursoNoEncontrado
 */
export async function anularUnRecibo(
  piezas: PiezasParaAnularUnRecibo,
  operador: Operador,
  { cobroId, ...anulacion }: Omit<AnulacionDelCobro, 'cobro' | 'autorizacionId'> & { cobroId: string },
): Promise<EventoDominio[]> {
  const cobro = await piezas.saldos.bloquear(cobroId);
  if (!cobro) throw new RecursoNoEncontrado('El recibo');
  return deshacerYAvisar(piezas, operador, { ...anulacion, cobro, autorizacionId: null });
}

const eventoDeCobroAnulado = (operador: Operador, cobro: CobroConSaldo, fechaDeAnulacion: string): CobroAnulado =>
  new CobroAnulado({
    cobroId: cobro.id,
    empresaId: operador.empresaId,
    clienteId: cobro.clienteId,
    montoCentavos: cobro.montoCentavos,
    fechaDeAnulacion,
  });
