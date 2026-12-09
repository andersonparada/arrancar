import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

export type CategoriaToxicologica = 'ia' | 'ib' | 'ii' | 'iii' | 'iv' | 'u';

/** Los datos agronómicos de un insumo (§5.5): sostienen la carencia, el registro y la dosis. */
export interface DatosDeInsumo {
  articuloId: string;
  ingredienteActivo: string | null;
  registro: string | null;
  diasDeCarencia: number | null;
  diasDeReingreso: number | null;
  categoriaToxicologica: CategoriaToxicologica | null;
  /** Decimal como texto, en la unidad base del artículo. */
  dosisPorHectarea: string | null;
}

/** Un dato del insumo no cumple sus reglas. */
export class DatosDeInsumoInvalidos extends DatoInvalido {
  readonly codigo = 'datos_de_insumo_invalidos';
}

function textoAcotado(valor: string | null, campo: string, maximo: number): string | null {
  const limpio = valor?.trim() ?? '';
  if (limpio.length > maximo) throw new DatosDeInsumoInvalidos(`"${campo}" no pasa de ${maximo} letras.`);
  return limpio || null;
}

function diasEnRango(valor: number | null, campo: string, maximo: number): number | null {
  if (valor === null) return null;
  if (!Number.isInteger(valor) || valor < 0 || valor > maximo)
    throw new DatosDeInsumoInvalidos(`"${campo}" va entre 0 y ${maximo} días.`);
  return valor;
}

function dosisValida(dosis: string | null): string | null {
  if (dosis === null) return null;
  if (!/^\d+(\.\d{1,4})?$/.test(dosis) || !/[1-9]/.test(dosis))
    throw new DatosDeInsumoInvalidos('La dosis por hectárea debe ser mayor que cero.');
  return dosis;
}

/** Recorta los textos y revisa los rangos: carencia de 0 a 365 días, reingreso de 0 a 30 y dosis mayor que cero. */
export function validarDatosDeInsumo(datos: DatosDeInsumo): DatosDeInsumo {
  return {
    ...datos,
    ingredienteActivo: textoAcotado(datos.ingredienteActivo, 'Ingrediente activo', 120),
    registro: textoAcotado(datos.registro, 'Registro', 40),
    diasDeCarencia: diasEnRango(datos.diasDeCarencia, 'Días de carencia', 365),
    diasDeReingreso: diasEnRango(datos.diasDeReingreso, 'Días de reingreso', 30),
    dosisPorHectarea: dosisValida(datos.dosisPorHectarea),
  };
}
