import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';
import { DiagnosticoInvalido } from './errores-de-reproduccion.js';

/** Lo que se sabe al diagnosticar una preñez. */
export interface DatosParaLaFechaProbable {
  fechaDelDiagnostico: string;
  /** Los días de gestación que tenía la hembra el día del diagnóstico. */
  diasDeGestacionAlDiagnostico: number;
  /** Los días que dura la gestación de su especie (del catálogo o de la configuración). */
  diasDeGestacionDeLaEspecie: number;
}

/**
 * La fecha probable de parto: el día del diagnóstico menos los días que ya llevaba de gestación, más los que dura la
 * gestación de la especie (`diseno-ganaderia.md` §7). La duración la pone quien llama: nunca hay un número fijo aquí.
 * @throws DiagnosticoInvalido si los días al diagnóstico superan la gestación de la especie.
 */
export function fechaProbableDeParto(datos: DatosParaLaFechaProbable): string {
  const { fechaDelDiagnostico, diasDeGestacionAlDiagnostico, diasDeGestacionDeLaEspecie } = datos;
  if (diasDeGestacionAlDiagnostico > diasDeGestacionDeLaEspecie)
    throw new DiagnosticoInvalido(
      `Los días de gestación (${diasDeGestacionAlDiagnostico}) pasan de lo que dura la gestación de la especie (${diasDeGestacionDeLaEspecie}).`,
    );
  return sumarDias(fechaDelDiagnostico, diasDeGestacionDeLaEspecie - diasDeGestacionAlDiagnostico);
}
