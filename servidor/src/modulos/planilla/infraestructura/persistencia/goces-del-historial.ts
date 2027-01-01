import type { HistorialDeLaPersona } from '../../aplicacion/puertos/puertos-de-finiquito.js';
import { diasDelPeriodo, sumarDias } from '../../dominio/periodos-de-planilla.js';
import { sinElSueldoDeLosGoces } from '../../dominio/vacaciones/complemento-del-goce.js';
import { leerGoces } from './consultas-de-goces.drizzle.js';
import type { Fila } from './pendientes-para-finiquito.js';

/** El goce registrado: sus días hábiles restan del derecho y sus días salen del promedio del año siguiente. */
const goceDe = (fila: Fila) => ({
  desde: String(fila['primer_dia']),
  hasta: String(fila['ultimo_dia']),
  dias: String(fila['dias_habiles']),
  saleDeLaVentana: true,
  noRestaDelDerecho: fila['pago'] === 'ya_pagado',
});

/** Los goces de cada persona; el sueldo de los «con su sueldo» sale además de su base de vacaciones. */
export async function anotarGoces(historiales: Map<string, HistorialDeLaPersona>): Promise<void> {
  const conSuSueldo = new Map<string, string[]>();
  for (const fila of await leerGoces([...historiales.keys()])) {
    const id = String(fila['trabajador_id']);
    historiales.get(id)?.goces.push(goceDe(fila));
    if (fila['pago'] === 'con_su_sueldo')
      conSuSueldo.set(id, [...(conSuSueldo.get(id) ?? []), ...fechasDelRango(fila)]);
  }
  for (const [id, fechas] of conSuSueldo) {
    const destino = historiales.get(id);
    if (destino) destino.recibos = sinElSueldoDeLosGoces(destino.recibos, fechas);
  }
}

const fechasDelRango = (fila: Fila): string[] => {
  const desde = String(fila['primer_dia']);
  const dias = diasDelPeriodo({ desde, hasta: String(fila['ultimo_dia']) });
  return Array.from({ length: dias }, (_, i) => sumarDias(desde, i));
};
