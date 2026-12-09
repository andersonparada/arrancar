import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/**
 * Lo que Ganadería sabe de una parcela de Parcelas que se usa como potrero (`docs/modulos/diseno-ganaderia.md` §5.6).
 * Todo es opcional: una parcela sin fila también puede recibir animales.
 */
export interface DatosDePotrero {
  tipoDePasto: string | null;
  fuenteDeAgua: string | null;
  /** Unidades animal que aguanta el potrero; texto decimal con hasta dos decimales. */
  capacidadUa: string | null;
  diasDeDescanso: number | null;
  observaciones: string | null;
}

/** Un dato del potrero no cumple sus reglas. */
export class PotreroInvalido extends DatoInvalido {
  readonly codigo = 'potrero_invalido';
}

/** La parcela tiene animales en la fecha o después: no se inactiva. */
export class ParcelaConAnimales extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_con_animales';
}

/** La parcela tiene historia ganadera (animales que estuvieron en ella): se inactiva, no se elimina. */
export class ParcelaConHistoriaGanadera extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_con_historia_ganadera';
}

const LIMITE_DE_CAPACIDAD = 100000;

function revisarTexto(valor: string | null, campo: string, maximo: number): void {
  if (valor !== null && (valor.length < 1 || valor.length > maximo))
    throw new PotreroInvalido(`«${campo}» lleva entre 1 y ${maximo} caracteres.`);
}

function revisarCapacidad(capacidad: string | null): void {
  if (capacidad === null) return;
  const valor = Number(capacidad);
  if (!Number.isFinite(valor) || valor <= 0 || valor >= LIMITE_DE_CAPACIDAD)
    throw new PotreroInvalido('La capacidad en unidades animal debe ser mayor que cero.');
}

function revisarDescanso(dias: number | null): void {
  if (dias !== null && (!Number.isInteger(dias) || dias < 1 || dias > 365))
    throw new PotreroInvalido('Los días de descanso van de 1 a 365.');
}

/** @throws PotreroInvalido si un dato no cumple sus reglas. */
export function validarPotrero(datos: DatosDePotrero): DatosDePotrero {
  revisarTexto(datos.tipoDePasto, 'Tipo de pasto', 80);
  revisarTexto(datos.fuenteDeAgua, 'Fuente de agua', 80);
  revisarTexto(datos.observaciones, 'Observaciones', 500);
  revisarCapacidad(datos.capacidadUa);
  revisarDescanso(datos.diasDeDescanso);
  return datos;
}
