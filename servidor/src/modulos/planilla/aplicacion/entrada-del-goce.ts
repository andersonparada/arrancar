import { ultimoAniversario } from '../dominio/calculo/finiquito/fechas.js';
import type { EntradaDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';
import { entradaDeFiniquito, type CifrasLeidasParaElFiniquito } from './armador-de-finiquito.js';
import type { CondicionDeSalario, HistorialDeLaPersona, PoliticaDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { RelacionParaLoDebido } from './puertos/puertos-de-pagos-de-prestacion.js';

export interface DatosParaLaEntradaDelGoce {
  relacion: RelacionParaLoDebido;
  primerDia: string;
  historial: HistorialDeLaPersona;
  politica: PoliticaDeFiniquito;
  cifras: CifrasLeidasParaElFiniquito;
}

/** La condición de salario que regía el primer día del goce. */
export const condicionDelGoce = (relacion: RelacionParaLoDebido, primerDia: string): CondicionDeSalario | undefined =>
  relacion.condiciones.findLast(({ vigenteDesde }) => vigenteDesde <= primerDia) ?? relacion.condiciones[0];

/**
 * El día que cierra la ventana del diario (CT art. 134): el anterior al último aniversario cumplido o, sin cumplir el año,
 * el anterior a salir.
 */
export function cierreDeLaVentana(antiguedadDesde: string, primerDia: string): string {
  const aniversario = ultimoAniversario(antiguedadDesde, primerDia);
  const cierre = sumarDias(aniversario > antiguedadDesde ? aniversario : primerDia, -1);
  return cierre > antiguedadDesde ? cierre : antiguedadDesde;
}

/**
 * La entrada del finiquito cortada en `fechaDeFin`, con el salario de la fecha del goce. A sueldo fijo nunca vale menos que
 * su sueldo, aunque la empresa liquide el aguinaldo por promedio.
 */
export function entradaDelGoce(datos: DatosParaLaEntradaDelGoce, fechaDeFin: string): EntradaDeFiniquito {
  const { relacion, primerDia, historial, politica, cifras } = datos;
  const condicion = condicionDelGoce(relacion, primerDia);
  const salario = condicion && {
    tipoDePago: condicion.tipoDePago,
    unidadDelSalario: condicion.unidadDelSalario,
    salarioBase: condicion.salarioBase,
  };
  return entradaDeFiniquito(
    { ...relacion, ...salario, fechaDeFin },
    { historial, cifras, politica: { ...politica, baseDeAguinaldoYBono14: 'max_vigente_o_promedio' } },
  );
}
