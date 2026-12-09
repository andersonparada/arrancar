import { esFechaValida } from './datos-de-ciclo.js';
import { FechaDeLaborInvalida, JornalesNoSonMedios, LaborInvalida } from './errores-de-labores.js';

/** Los días antes de la siembra planeada en que ya se admite una labor (preparación del suelo). */
export const DIAS_DE_PREPARACION = 120;

/** El máximo de medios jornales en una labor (10,000 jornales). */
export const MAXIMO_DE_MEDIOS = 20000;

/** Un trabajador del detalle de la labor. */
export interface DatosDeTrabajador {
  jornaleroId: string | null;
  nombre: string;
  /** Trece dígitos, ya validado como DPI. */
  dpi: string | null;
  medios: number;
  afiliado: boolean;
}

/** Lo que se sabe de una máquina que trabajó en la labor. */
export interface DatosDeMaquina {
  activoFijoId: string;
  /** Centésimas de hora. */
  horasCentesimas: number;
}

/** Lo que el usuario escribe de una labor, ya con los jornales en medios y el dinero en centavos. */
export interface DatosDeLabor {
  cicloId: string;
  localidadId: string;
  parcelaId: string | null;
  fecha: string;
  tipoDeLaborId: string;
  rubroId: string;
  medios: number;
  mediosConIgss: number;
  /** Nulo solo si no hay jornales. */
  tarifaCentavos: number | null;
  /** Lo que se copia de la configuración de la empresa en ese momento. */
  bonificacionCentavos: number;
  factorDePrestaciones: number;
  factorDeCuotasPatronales: number;
  trabajadores: DatosDeTrabajador[];
  maquina: DatosDeMaquina | null;
  /** Centésimas de m². */
  areaTrabajadaCentesimas: number | null;
  observaciones: string | null;
}

/** El día `dias` antes de `fecha` (`AAAA-MM-DD`). */
function restarDias(fecha: string, dias: number): string {
  const resultado = new Date(`${fecha}T00:00:00Z`);
  resultado.setUTCDate(resultado.getUTCDate() - dias);
  return resultado.toISOString().slice(0, 10);
}

/**
 * La labor no es futura ni anterior en más de 120 días a la siembra planeada del ciclo.
 * @throws FechaDeLaborInvalida si no cumple.
 */
export function exigirFechaDeLabor(fecha: string, limites: { hoy: string; siembraPlaneada: string }): void {
  if (!esFechaValida(fecha)) throw new FechaDeLaborInvalida('La fecha de la labor no es válida.');
  if (fecha > limites.hoy) throw new FechaDeLaborInvalida('La labor no puede tener fecha futura.');
  if (fecha < restarDias(limites.siembraPlaneada, DIAS_DE_PREPARACION))
    throw new FechaDeLaborInvalida(
      `La labor es de más de ${DIAS_DE_PREPARACION} días antes de la siembra planeada del ciclo.`,
    );
}

/** Los medios jornales que escribió el usuario (`"2.5"` son 5 medios). @throws JornalesNoSonMedios si no son múltiplo de 0.5. */
export function mediosDe(texto: string, campo: string): number {
  const centesimas = Math.round(Number(texto) * 100);
  if (!Number.isFinite(centesimas) || centesimas < 0 || centesimas % 50 !== 0) throw new JornalesNoSonMedios(campo);
  return centesimas / 50;
}

/** Los medios jornales como texto de dos decimales (`5` → `"2.50"`). */
export function textoDeMedios(medios: number): string {
  return (medios / 2).toFixed(2);
}

function exigirJornales(datos: DatosDeLabor): void {
  if (datos.medios > MAXIMO_DE_MEDIOS) throw new LaborInvalida('Una labor no pasa de 10,000 jornales.');
  if (datos.tarifaCentavos !== null && datos.tarifaCentavos < 0)
    throw new LaborInvalida('La tarifa no puede ser negativa.');
  if (datos.medios > 0 && datos.tarifaCentavos === null) throw new LaborInvalida('Con jornales hace falta la tarifa.');
  if (datos.mediosConIgss > datos.medios)
    throw new LaborInvalida('Los jornales en el IGSS no pueden pasar de los jornales de la labor.');
}

function exigirDetalle({ trabajadores, medios, mediosConIgss }: DatosDeLabor): void {
  if (trabajadores.length === 0) return;
  const suma = trabajadores.reduce((total, t) => total + t.medios, 0);
  if (suma !== medios) throw new LaborInvalida('Los jornales del detalle no suman los de la labor.');
  const conIgss = trabajadores.filter((t) => t.afiliado).reduce((total, t) => total + t.medios, 0);
  if (conIgss !== mediosConIgss)
    throw new LaborInvalida('Los jornales en el IGSS no son los de los trabajadores afiliados del detalle.');
  if (trabajadores.some((t) => t.medios <= 0)) throw new LaborInvalida('Cada trabajador lleva al menos medio jornal.');
}

/** Lo demás: la máquina y el área, y el largo de las observaciones. */
function exigirComplementos(datos: DatosDeLabor): void {
  if (datos.maquina !== null && datos.maquina.horasCentesimas <= 0)
    throw new LaborInvalida('Las horas de la máquina deben ser mayores que cero.');
  if (datos.areaTrabajadaCentesimas !== null && datos.areaTrabajadaCentesimas <= 0)
    throw new LaborInvalida('El área trabajada debe ser mayor que cero.');
  if (datos.observaciones !== null && (datos.observaciones.length < 1 || datos.observaciones.length > 300))
    throw new LaborInvalida('Las observaciones llevan de 1 a 300 caracteres.');
}

/** @throws LaborInvalida si los datos no cumplen las reglas de §5.9. */
export function exigirLaborValida(datos: DatosDeLabor): void {
  exigirJornales(datos);
  exigirDetalle(datos);
  exigirComplementos(datos);
}
