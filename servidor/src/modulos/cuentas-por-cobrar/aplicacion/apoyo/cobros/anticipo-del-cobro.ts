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

/** Cada naturaleza pregunta solo lo que su aviso necesita. */
export async function avisosDe(
  entorno: Pick<EntornoDelCobro, 'inscrita' | 'regimenGeneral'>,
  anticipo: DatosDeAnticipo,
  { operador, fecha }: { operador: Operador; fecha: string },
): Promise<string[]> {
  const deServicio = anticipo.naturaleza === 'servicio';
  const regimenGeneral = deServicio && (await entorno.regimenGeneral(operador, fecha));
  const inscrita = !deServicio && (await entorno.inscrita(operador));
  return avisosDeAnticipo(anticipo, { regimenGeneral, inscrita });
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
  const avisos = anticipo ? await avisosDe(entorno, anticipo, { operador, fecha: cobro.fecha }) : [];
  const aFavor = saldoAFavorDelCobro(cobro.montoCentavos, cobro.lineas);
  if (aFavor > 0) avisos.push(`Quedan Q${deCentavos(aFavor)} a favor del cliente.`);
  return { anticipo, avisos };
}
