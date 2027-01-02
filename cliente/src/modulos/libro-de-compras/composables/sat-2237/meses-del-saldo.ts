import { periodoAnterior } from '../libro/datos-del-libro';
import { nombreDelPeriodo } from '../periodos/datos-de-periodos';

export interface MesDelSaldo {
  periodo: string;
  texto: string;
}

/** Dónde se resuelve el saldo que falta: el mes que se ve (se escribe al declararlo) y el anterior (se declara). */
export function mesesDelSaldo(periodo: string): MesDelSaldo[] {
  const mes = periodo.slice(0, 7);
  const [anio, numero] = mes.split('-').map(Number);
  const anterior = periodoAnterior(new Date(anio!, numero! - 1, 1));
  return [
    { periodo: mes, texto: `Abrir ${nombreDelPeriodo(mes).toLocaleLowerCase('es')} para escribirlo` },
    { periodo: anterior, texto: `Abrir ${nombreDelPeriodo(anterior).toLocaleLowerCase('es')} para declararlo` },
  ];
}
