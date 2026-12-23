import {
  esDeLaClase,
  sumar,
  type ClaseDeCartera,
  type ClienteDeCartera,
  type FiltroDeClase,
} from './cartera-al-corte.js';

/** Un castigo o una recuperación, con fecha en el período o anulado dentro de él. Dinero en centavos. */
export interface CastigoDelPeriodo extends ClienteDeCartera {
  id: string;
  tipo: 'castigo' | 'recuperacion';
  /** El correlativo del castigo (la recuperación lleva el de su castigo). */
  numero: string;
  fecha: string;
  clase: ClaseDeCartera;
  documento: string;
  causa: string;
  regimenIsr: string;
  montoCentavos: number;
  motivo: string;
  respaldo: string | null;
  fechaDeAnulacion: string | null;
}

interface Rango {
  desde: string;
  hasta: string;
  clase: FiltroDeClase;
}

/** Castigos y recuperaciones del período (§14.2); lo anulado después del día final sigue contando. */
export function armarCastigos(todos: readonly CastigoDelPeriodo[], { desde, hasta, clase }: Rango) {
  const delRango = todos.filter((f) => f.fecha <= hasta);
  const filas = delRango.filter((f) => esDeLaClase(clase, f.clase));
  const cuenta = (f: CastigoDelPeriodo) =>
    f.fecha >= desde && (f.fechaDeAnulacion === null || f.fechaDeAnulacion > hasta);
  const total = (lista: CastigoDelPeriodo[], tipo: CastigoDelPeriodo['tipo']) =>
    sumar(lista, (f) => (f.tipo === tipo && cuenta(f) ? f.montoCentavos : 0));
  const fuera = delRango.filter((f) => !esDeLaClase(clase, f.clase));
  return {
    filas,
    totales: {
      castigadoCentavos: total(filas, 'castigo'),
      recuperadoCentavos: total(filas, 'recuperacion'),
    },
    excluido:
      clase === 'todas'
        ? null
        : { castigadoCentavos: total(fuera, 'castigo'), recuperadoCentavos: total(fuera, 'recuperacion') },
  };
}
