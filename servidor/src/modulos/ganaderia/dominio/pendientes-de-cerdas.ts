import { diasEntre, sumarDias } from './ganancia-diaria.js';

/** Las ventanas de días de las listas de las cerdas: solo ordenan una lista, por eso viven aquí y no se configuran. */
export const DIAS_PARA_REPETIR_CELO = { desde: 18, hasta: 24 } as const;
export const DIAS_MAXIMOS_PARA_DIAGNOSTICAR = 40;
export const DIAS_DE_AVISO_ANTES_DEL_PARTO = 7;
export const DIAS_DE_ESPERA_TRAS_LA_FECHA_PROBABLE = 20;
export const DIAS_PARA_SERVIR_A_LA_DESTETADA = { desde: 7, hasta: 45 } as const;
/** «Por destetar» sale pasado el mayor entre estos días y los configurados más el margen. */
const DIAS_MINIMOS_EN_LA_LISTA = 60;
const MARGEN_DESPUES_DEL_DESTETE = 30;

const dentro = (dias: number, { desde, hasta }: { desde: number; hasta: number }) => dias >= desde && dias <= hasta;

/** El día en que la servida puede repetir celo, si hoy está en la ventana. */
export function fechaDeRepetirCelo(servicio: string, hoy: string): string | null {
  return dentro(diasEntre(servicio, hoy), DIAS_PARA_REPETIR_CELO)
    ? sumarDias(servicio, DIAS_PARA_REPETIR_CELO.desde)
    : null;
}

/** Si a la servida aún se le puede diagnosticar: pasados estos días ya no tiene sentido en la lista. */
export const aunSeDiagnostica = (servicio: string, hoy: string): boolean =>
  diasEntre(servicio, hoy) <= DIAS_MAXIMOS_PARA_DIAGNOSTICAR;

/** Si el parto de esa fecha ya entra en «Parto próximo» (también el atrasado). */
export const partoEstaCerca = (fechaProbable: string, hoy: string): boolean =>
  diasEntre(hoy, fechaProbable) <= DIAS_DE_AVISO_ANTES_DEL_PARTO;

/** Si a la servida sin diagnóstico todavía se la espera: pasado el plazo, lo más seguro es que no quedó cargada. */
export const aunSeEsperaElParto = (fechaProbable: string, hoy: string): boolean =>
  diasEntre(fechaProbable, hoy) <= DIAS_DE_ESPERA_TRAS_LA_FECHA_PROBABLE;

/** El día en que toca destetar la camada, si hoy entra en la lista: desde los días configurados y con tope. */
export function fechaDeDestetarLaCamada(parto: string, dias: number, hoy: string): string | null {
  const hasta = Math.max(DIAS_MINIMOS_EN_LA_LISTA, dias + MARGEN_DESPUES_DEL_DESTETE);
  return dentro(diasEntre(parto, hoy), { desde: dias, hasta }) ? sumarDias(parto, dias) : null;
}

/** El día desde el que se avisa que la destetada sigue sin servir, si hoy está en la ventana. */
export function fechaDeServirLaDestetada(destete: string, hoy: string): string | null {
  return dentro(diasEntre(destete, hoy), DIAS_PARA_SERVIR_A_LA_DESTETADA)
    ? sumarDias(destete, DIAS_PARA_SERVIR_A_LA_DESTETADA.desde)
    : null;
}
