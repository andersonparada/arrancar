import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import {
  avisoDeIsrConDiferencia,
  type AvisoDeDeclaracion,
} from '../../../dominio/declaraciones/avisos-de-declaracion.js';
import type { MesDeRetencionDelIsr } from '../../puertos/puertos-de-declaraciones.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';

/** Los avisos de los últimos doce pagos vigentes de ISR contra lo que hoy suman las planillas de su mes. */
export async function diferenciasDelIsr(
  { pagosDeIsr, consultas }: Pick<DependenciasDeDeclaraciones, 'pagosDeIsr' | 'consultas'>,
  por: MesDeRetencionDelIsr,
): Promise<AvisoDeDeclaracion[]> {
  const vigentes = (await pagosDeIsr.listar()).filter((pago) => pago.estado === 'vigente').slice(0, 12);
  const avisos = await unoPorUno(vigentes, async (pago) =>
    avisoDeIsrConDiferencia({
      mes: pago.mes,
      retenidoCentavos: await consultas.isrRetenidoDelMes(pago.mes, por),
      pagadoCentavos: pago.montoCentavos,
    }),
  );
  return avisos.filter((aviso): aviso is AvisoDeDeclaracion => aviso !== null);
}
