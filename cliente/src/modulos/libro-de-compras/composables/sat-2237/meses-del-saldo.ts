import { mesDe } from '../documentos/filtros-de-documentos';
import { periodoAnterior } from '../libro/datos-del-libro';
import { nombreDelPeriodo } from '../periodos/datos-de-periodos';

export interface MesDelSaldo {
  periodo: string;
  texto: string;
}

const abrir = (mes: string): string => `Abrir ${nombreDelPeriodo(mes).toLocaleLowerCase('es')}`;

/**
 * Dónde se resuelve el saldo que falta: el mes que se ve (se escribe al declararlo, así que solo si ya terminó) y el
 * anterior. El enlace al anterior no dice para qué: el aviso ya explica si falta declararlo o es otra cosa.
 */
export function mesesDelSaldo(periodo: string, hoy: Date): MesDelSaldo[] {
  const mes = periodo.slice(0, 7);
  const [anio, numero] = mes.split('-').map(Number);
  const anterior = periodoAnterior(new Date(anio!, numero! - 1, 1));
  const delMes = mes < mesDe(hoy) ? [{ periodo: mes, texto: `${abrir(mes)} para escribirlo` }] : [];
  return [...delMes, { periodo: anterior, texto: abrir(anterior) }];
}
