import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { RentaMezclaCicloYBolsa } from './errores-de-renta-en-especie.js';
import type { AvisoDeRenta } from './politica-de-renta.js';
import { ocupaTodoElContrato } from './tierra-del-contrato.js';

/** Una renta en especie vigente de un contrato con lo del ciclo donde cayó (vacío en la bolsa común). */
export interface RentaDelContrato {
  cicloId: string | null;
  /** Primer día del mes devengado. */
  mes: string;
  cantidad: string;
  articuloId: string;
  /** De la siembra (real o planeada) del ciclo, o nulo si no hay ciclo. */
  desde: string | null;
  /** Del cierre o de la cosecha esperada del ciclo; nulo si sigue abierto sin fecha. */
  hasta: string | null;
  parcelasDelCiclo: string[];
}

/** El ciclo destino de una renta, con lo que decide su vida y su tope. */
export interface CicloDeRenta {
  cicloId: string;
  parcelas: string[];
  /** La siembra real o, sin ella, la planeada. */
  desde: string | null;
  /** El cierre o, sin él, la cosecha esperada. */
  hasta: string | null;
  cierre: string | null;
  /** La fecha del primer costo vigente del ciclo (sin contar la renta en especie). */
  primerCosto: string | null;
  produccionEsperada: string | null;
  /**
   * Lo cosechado y vigente del artículo de la renta, en las parcelas del contrato (cuatro decimales); nulo si el ciclo no
   * tiene cosechas todavía.
   */
  cosechado: string | null;
}

/**
 * Por qué el mes no cae en la vida del ciclo, o nulo si cae: entre el mes más temprano (siembra real o planeada y primer
 * costo vigente) y el del cierre, o el de hoy si el ciclo sigue abierto.
 */
export function motivoFueraDeLaVida(ciclo: CicloDeRenta, entrada: { mes: string; hoy: string }): string | null {
  const inicio = [ciclo.desde, ciclo.primerCosto].filter((fecha): fecha is string => fecha !== null).sort()[0];
  const mes = entrada.mes.slice(0, 7);
  if (inicio !== undefined && mes < inicio.slice(0, 7)) return `el ciclo empezó en ${inicio.slice(0, 7)}`;
  const fin = ciclo.cierre ?? entrada.hoy;
  if (mes > fin.slice(0, 7)) return `el ciclo se cerró en ${fin.slice(0, 7)}`;
  return null;
}

/**
 * En un mismo contrato y mes no se mezclan ciclos y bolsa si los ciclos ocupan todas las parcelas del contrato (el
 * costo se contaría dos veces); si ocupan solo algunas se permite con aviso.
 * @throws RentaMezclaCicloYBolsa si los ciclos ocupan todas las parcelas.
 */
export function revisarMezclaDeDestinos(
  contrato: ContratoDeRenta,
  entrada: { rentas: readonly RentaDelContrato[]; mes: string; cicloDestino: CicloDeRenta | null },
): AvisoDeRenta[] {
  const { rentas, mes, cicloDestino } = entrada;
  const delMes = rentas.filter((renta) => renta.mes === mes);
  const contrarias = delMes.filter((renta) => (renta.cicloId === null) !== (cicloDestino === null));
  if (contrarias.length === 0) return [];
  const ocupadas = new Set([...(cicloDestino?.parcelas ?? []), ...delMes.flatMap((renta) => renta.parcelasDelCiclo)]);
  if (ocupaTodoElContrato(contrato, ocupadas)) throw new RentaMezclaCicloYBolsa();
  return [
    {
      codigo: 'renta_mezcla_ciclo_y_bolsa',
      mensaje:
        'Ese mes el contrato ya tiene renta en ciclos y en la bolsa común sobre parcelas distintas: revise que no se cuente dos veces el mismo costo.',
    },
  ];
}
