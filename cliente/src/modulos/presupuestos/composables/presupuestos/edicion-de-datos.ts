import { opcionesDeMeses, mesesDe, mesSiguiente, sumarMeses } from './meses';
import type { DatosPresupuesto } from '../../servicios/presupuestos.api';

/** Lo que muestran los campos del presupuesto mientras se escribe. */
export interface EdicionDePresupuesto {
  nombre: string;
  mesInicial: string;
  meses: string | number;
}

/** Un presupuesto nuevo ya viene llenado: empieza el mes que viene y dura un año. */
export function edicionDeDatos(datos?: DatosPresupuesto, hoy = new Date()): EdicionDePresupuesto {
  if (datos) return { nombre: datos.nombre, mesInicial: datos.mesInicial, meses: datos.meses };
  const mesInicial = mesSiguiente(hoy);
  return { nombre: `Presupuesto ${mesInicial.slice(0, 4)}`, mesInicial, meses: 12 };
}

export const datosDePresupuesto = (edicion: EdicionDePresupuesto): DatosPresupuesto => ({
  nombre: edicion.nombre.trim(),
  mesInicial: edicion.mesInicial,
  meses: Number(edicion.meses || 0),
});

/** Los meses en que puede empezar: un año atrás y dos adelante, más el ya elegido. */
export function opcionesDeInicio(elegido: string, hoy = new Date()) {
  const desde = sumarMeses(mesSiguiente(hoy), -13);
  const meses = mesesDe(desde, 37);
  return opcionesDeMeses(meses.includes(elegido) ? meses : [elegido, ...meses].sort());
}
