import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  avisosDeAnticipo,
  esAnticipo,
  revisarAnticipo,
  type AnticipoPedido,
  type DatosDeAnticipo,
} from '../../../dominio/cobros/anticipos.js';
import type { FormaDeCobroNuevo } from '../../../dominio/cobros/cobro.js';
import { DteDeAnticipoRepetido } from '../../../dominio/cobros/errores-de-anticipos.js';
import { saldoAFavorDelCobro } from '../../../dominio/cobros/lineas-del-cobro.js';
import type { AplicacionACargo } from '../../../dominio/reparto-de-abono.js';
import type { ConfiguracionDeCobros, EntornoDelCobro, RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';

export interface DependenciasDelAnticipo {
  configuracion: ConfiguracionDeCobros;
  entorno: EntornoDelCobro;
  cobros: Pick<RepositorioDeCobros, 'dteDeAnticipoUsado'>;
}

export interface CobroConPosibleAnticipo {
  forma: FormaDeCobroNuevo;
  anticipo: AnticipoPedido | undefined;
  lineas: readonly AplicacionACargo[];
  montoCentavos: number;
  fecha: string;
}

/**
 * Los datos del anticipo, sus avisos (de dos ramas en servicios), que su recibo no esté en otro cobro y el aviso de lo
 * que queda a favor. Vale igual para el cobro de oficina y para el pago en caja (§24.10-F).
 * @throws las reglas de anticipos (`dominio/cobros/errores-de-anticipos`).
 */
export async function revisarElAnticipo(
  dependencias: DependenciasDelAnticipo,
  operador: Operador,
  cobro: CobroConPosibleAnticipo,
): Promise<{ anticipo: DatosDeAnticipo | null; avisos: string[] }> {
  const { configuracion, entorno, cobros } = dependencias;
  const esUnAnticipo = esAnticipo(cobro.forma, cobro.lineas.length);
  const tratamiento = await configuracion.tratamientoDeAnticipos(operador);
  const anticipo = revisarAnticipo(cobro.anticipo, { esUnAnticipo, tratamiento });
  if (anticipo?.dte && (await cobros.dteDeAnticipoUsado(anticipo.dte.autorizacionFel))) {
    throw new DteDeAnticipoRepetido();
  }
  const regimenGeneral = anticipo?.naturaleza === 'servicio' && (await entorno.regimenGeneral(operador, cobro.fecha));
  const avisos = anticipo ? avisosDeAnticipo(anticipo, { regimenGeneral }) : [];
  const aFavor = saldoAFavorDelCobro(cobro.montoCentavos, cobro.lineas);
  if (aFavor > 0) avisos.push(`Quedan Q${deCentavos(aFavor)} a favor del cliente.`);
  return { anticipo, avisos };
}
