import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { CargoParaCobrar } from '../../../dominio/cobros/lineas-del-cobro.js';
import { fechaDeEfecto } from '../../../dominio/documento-por-cobrar.js';
import { avisoDeReapertura, CobroAntesDeLaReapertura } from '../../../dominio/saldo-reabierto.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import type { ConfiguracionDeCobros } from '../../puertos/puertos-de-cobros.js';
import { reaperturas, type Rebaja } from '../saldo-reabierto.js';

interface Dependencias {
  cabida: CabidaDeMovimientos;
  reloj: Reloj;
  configuracion: ConfiguracionDeCobros;
}

export interface CobroPorFechar {
  fecha: string;
  cargos: ReadonlyMap<string, CargoParaCobrar>;
  /** Todo lo que el cobro rebaja: aplicaciones, retenciones y diferencias. */
  rebajas: readonly Rebaja[];
}

export interface FechasDeEfecto {
  /** Desde qué día cuenta el cobro en cada cargo. */
  de: (cargoId: string) => string;
  avisos: string[];
}

/**
 * Un cobro conserva su fecha; en cada cargo cuenta desde ella, desde que el cargo entró a la cartera o, si el saldo se
 * reabrió, desde el primer día en que cabe. La empresa puede pedir que ese último caso no se registre.
 * @throws CobroAntesDeLaReapertura
 */
export async function fechasDeEfecto(
  { cabida, reloj, configuracion }: Dependencias,
  operador: Operador,
  { fecha, cargos, rebajas }: CobroPorFechar,
): Promise<FechasDeEfecto> {
  const reabiertos = await reaperturas(cabida, rebajas, await reloj.hoy(operador));
  const entrada = (cargoId: string) => fechaDeEfecto(fecha, cargos.get(cargoId)!.documento);
  const tardios = [...reabiertos].filter(([cargoId, desde]) => desde > entrada(cargoId));
  if (tardios.length > 0 && (await configuracion.anteUnaReapertura(operador)) === 'bloquear') {
    throw new CobroAntesDeLaReapertura(tardios[0]![1]);
  }
  const efecto = new Map(tardios);
  return {
    de: (cargoId) => efecto.get(cargoId) ?? entrada(cargoId),
    avisos: [...new Set(tardios.map(([, desde]) => avisoDeReapertura(desde)))],
  };
}
