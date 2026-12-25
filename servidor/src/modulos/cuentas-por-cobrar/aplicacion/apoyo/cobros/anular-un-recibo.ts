import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { destinoDelDinero } from '../../../dominio/cobros/eventos-de-cobros.js';
import { CobroAnulado } from '../../../dominio/eventos-de-saldo.js';
import type { LineaPorAnular } from '../../puertos/puertos-de-anulacion.js';
import type { RepositorioDeDevoluciones } from '../../puertos/puertos-de-devoluciones.js';
import type { SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import {
  DeshacerElCobro,
  type AnulacionDelCobro,
  type LoQueColgaDelCobro,
  type LoQuePasoEnBancos,
} from './deshacer-el-cobro.js';
import type { DependenciasDeDeshacerCobro } from './dependencias-de-anulacion.js';

export type PiezasParaAnularUnRecibo = DependenciasDeDeshacerCobro & {
  saldos: Pick<SaldosDeCobros, 'bloquear'>;
  devoluciones: Pick<RepositorioDeDevoluciones, 'tieneVigentesDelCobro'>;
};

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
  const { eventos, enBancos } = await deshacer.ejecutar(operador, anulacion, colgado);
  const fila = await piezas.lecturas.buscar(anulacion.cobro.id);
  const esAnticipo = Boolean(fila?.cobro.anticipo);
  return [eventoDeCobroAnulado(operador, { ...anulacion, colgado, esAnticipo, enBancos }), ...eventos];
}

/**
 * Como `deshacerYAvisar`, para quien solo tiene el id del recibo (ya bloqueado).
 * @throws RecursoNoEncontrado
 */
export async function anularUnRecibo(
  piezas: PiezasParaAnularUnRecibo,
  operador: Operador,
  { cobroId, ...anulacion }: Omit<AnulacionDelCobro, 'cobro'> & { cobroId: string },
): Promise<EventoDominio[]> {
  const cobro = await piezas.saldos.bloquear(cobroId);
  if (!cobro) throw new RecursoNoEncontrado('El recibo');
  return deshacerYAvisar(piezas, operador, { ...anulacion, cobro });
}

/** Lo que se revierte de un cargo, con la fecha desde la que contaba. */
const loAplicado = ({ cargoId, montoCentavos, fecha }: LineaPorAnular) => ({ cargoId, montoCentavos, fecha });

const retenido = (linea: LoQueColgaDelCobro['retenciones'][number]) => ({
  ...loAplicado(linea),
  retencionRecibidaId: linea.retencionRecibidaId,
});

function eventoDeCobroAnulado(
  operador: Operador,
  {
    cobro,
    fecha,
    colgado,
    esAnticipo,
    devueltoCon,
    enBancos,
  }: AnulacionDelCobro & { colgado: LoQueColgaDelCobro; esAnticipo: boolean; enBancos: LoQuePasoEnBancos },
): CobroAnulado {
  return new CobroAnulado({
    ...{ cobroId: cobro.id, empresaId: operador.empresaId, clienteId: cobro.clienteId },
    ...{ montoCentavos: cobro.montoCentavos, fechaDeAnulacion: fecha, ventaId: cobro.ventaId ?? null },
    ...{ forma: cobro.forma, medio: cobro.medio, destinoDelDinero: destinoDelDinero(cobro) },
    ...enBancos,
    aplicaciones: colgado.aplicaciones.map(loAplicado),
    retenciones: colgado.retenciones.map(retenido),
    saldoAFavorCentavos: cobro.libreCentavos,
    esAnticipo,
    ...(devueltoCon ? { devueltoCon } : {}),
  });
}
