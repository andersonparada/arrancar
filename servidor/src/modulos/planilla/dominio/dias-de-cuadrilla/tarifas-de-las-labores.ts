/**
 * El precio pactado de la labor también es salario estipulado (CT arts. 121 y 128): cuenta en lo menos que toca por lo que
 * quedó por revisar (§4.5).
 */
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { esperanPorLabor, type LaborConHoras } from './atencion-de-revision.js';
import type { TarifaOrdinaria } from './pago-aparte.js';

export type LaborDelPago = LaborConHoras & {
  /** La guardada, en días; la labor por día que se suma al jornal lleva cero. */
  parte: string;
};

export interface TarifasDeLasLabores {
  tarifas: TarifaOrdinaria[];
  /** A alguna le falta su precio: lo que toca puede ser más de lo calculado. */
  sinPrecio: boolean;
}

export interface LoQueSeMide {
  /** Centésimas de las horas de su jornada. */
  jornada: number;
  /** Las horas sobre las que se midió ese día, si tuvo horario corto. */
  horasDelDia?: number;
  /** Centésimas de las horas extra que esperaban; nulas en el descanso o asueto. */
  esperan: number | null;
}

/** Las labores por hora donde quedaron las horas que esperan; si se escribieron aparte o es descanso, todas. */
function lasQueMandan(
  labores: readonly LaborDelPago[],
  { jornada, horasDelDia = jornada, esperan }: LoQueSeMide,
): readonly LaborDelPago[] {
  if (esperan === null) return labores;
  const porLabor = esperanPorLabor(labores, horasDelDia, esperan);
  const conHoras = labores.filter((_, i) => porLabor[i]! > 0);
  return conHoras.length > 0 ? conHoras : labores;
}

const seMidePorTiempo = ({ forma, parte }: LaborDelPago) => forma === 'hora' || (forma === 'dia' && Number(parte) > 0);

/** La hora de cada labor por hora, y la de cada labor por día con precio propio (su precio entre la jornada). */
export function tarifasDeLasLabores(labores: readonly LaborDelPago[], medida: LoQueSeMide): TarifasDeLasLabores {
  const suyas = lasQueMandan(labores, medida).filter(seMidePorTiempo);
  const tarifas = suyas.flatMap(({ forma, precio }) =>
    precio === null ? [] : [{ centavos: aCentavos(precio), horas: forma === 'hora' ? 100 : medida.jornada }],
  );
  return { tarifas, sinPrecio: suyas.some(({ precioPendiente }) => precioPendiente) };
}
