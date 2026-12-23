/** Lo de una línea que decide si cuenta para comparar con el mínimo; la tienen una línea calculada y una guardada. */
export interface LineaParaElMinimo {
  tipo: string;
  origen: string;
  claveDeSistema: string | null;
  naturaleza: string;
  cuentaParaMinimo: boolean;
  monto: number;
}

/** La especie solo cuenta con actividad agrícola y hasta el 30 % del salario (Constitución art. 102 d; C1). */
const PORCENTAJE_TOPE_DE_LA_ESPECIE = 30;

/** Los complementos los pone el sistema, pero son parte del salario del día que completan. */
export const CLAVES_DE_COMPLEMENTOS = ['complemento_salario_minimo', 'complemento_al_jornal'] as const;

const esComplemento = (clave: string | null): boolean => CLAVES_DE_COMPLEMENTOS.some((propia) => propia === clave);

/**
 * Lo que se paga por jornada: lo de la condición, las novedades y los complementos, sin el séptimo ni los asuetos, que se
 * derivan de ello.
 */
const esSalarioPorJornada = ({ tipo, origen, claveDeSistema, cuentaParaMinimo }: LineaParaElMinimo): boolean =>
  tipo === 'ingreso' && cuentaParaMinimo && (origen !== 'sistema' || esComplemento(claveDeSistema));

/** El salario en dinero y la especie de alimentos de unas líneas, con el criterio único del mínimo (CT arts. 96 a, 126 y 127). */
export function salarioYEspecie(lineas: readonly LineaParaElMinimo[]): { dinero: number; especie: number } {
  const suma = (filtro: (linea: LineaParaElMinimo) => boolean) =>
    lineas.filter(filtro).reduce((total, { monto }) => total + monto, 0);
  const esEspecie = ({ naturaleza }: LineaParaElMinimo) => naturaleza === 'especie_alimentos_campo';
  return {
    dinero: suma((linea) => esSalarioPorJornada(linea) && !esEspecie(linea)),
    especie: suma(esEspecie),
  };
}

/** El dinero más la especie que cuenta: nada sin actividad agrícola y, con ella, hasta el 30 % del salario en dinero. */
export function totalParaElMinimo(partes: { dinero: number; especie: number }, agricola: boolean): number {
  const { dinero, especie } = partes;
  if (!agricola) return dinero;
  return dinero + Math.min(especie, Math.floor((dinero * PORCENTAJE_TOPE_DE_LA_ESPECIE) / 100));
}
