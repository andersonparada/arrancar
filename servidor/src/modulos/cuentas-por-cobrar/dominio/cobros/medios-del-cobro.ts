import { CobroDirectoNoDisponible, DatoDeCobroFaltante, MedioDeCobroNoAdmitido } from './errores-de-cobros.js';

/** Las formas con que se registra un cobro en este paso (las demás llegan con CXC-3b, CXC-5 y CXC-6). */
export const FORMAS_QUE_SE_REGISTRAN = ['deposito', 'nota_ligada', 'solo_retenciones', 'directo'] as const;
export type FormaQueSeRegistra = (typeof FORMAS_QUE_SE_REGISTRAN)[number];

export const MEDIOS_DE_COBRO = ['efectivo', 'cheque', 'transferencia', 'tarjeta'] as const;
export type MedioDeCobro = (typeof MEDIOS_DE_COBRO)[number];

/** Lo que de la empresa decide qué medios admite un cobro directo (§24.8-E). */
export interface EntornoDelDirecto {
  cajaEncendida: boolean;
  bancosActivo: boolean;
}

/** Cómo se llega el dato del medio: referencia (boleta, cheque, transferencia) y banco del cheque. */
export interface DatosDelMedio {
  medio: MedioDeCobro | null;
  referencia: string | null;
  bancoDelCheque: string | null;
}

/**
 * Los medios que admite un cobro directo (§24.8-E): con la caja apagada y Bancos activo, solo efectivo (lo demás se
 * deposita); sin Bancos, todos; con la caja encendida se usa la caja, salvo sin Bancos, que admite cheque,
 * transferencia y tarjeta (no efectivo, que es de la caja).
 */
export function mediosDelDirecto({ cajaEncendida, bancosActivo }: EntornoDelDirecto): readonly MedioDeCobro[] {
  if (cajaEncendida) return bancosActivo ? [] : ['cheque', 'transferencia', 'tarjeta'];
  return bancosActivo ? ['efectivo'] : MEDIOS_DE_COBRO;
}

const SIN_TARJETA: readonly MedioDeCobro[] = ['efectivo', 'cheque', 'transferencia'];

/**
 * El medio de la forma de cobro: obligatorio en depósito, nota y directo; ninguno en «solo retenciones».
 * @throws MedioDeCobroNoAdmitido, DatoDeCobroFaltante, CobroDirectoNoDisponible
 */
export function exigirMedio(
  forma: FormaQueSeRegistra,
  medio: MedioDeCobro | undefined,
  entorno: EntornoDelDirecto,
): MedioDeCobro | null {
  if (forma === 'solo_retenciones') {
    if (medio !== undefined) throw new MedioDeCobroNoAdmitido(forma);
    return null;
  }
  if (medio === undefined) throw new DatoDeCobroFaltante('medio', 'Elija el medio con que se cobró.');
  if (forma !== 'directo') {
    if (!SIN_TARJETA.includes(medio)) throw new MedioDeCobroNoAdmitido(forma);
    return medio;
  }
  const admitidos = mediosDelDirecto(entorno);
  if (admitidos.length === 0) throw new CobroDirectoNoDisponible();
  if (!admitidos.includes(medio)) throw new MedioDeCobroNoAdmitido(forma);
  return medio;
}

/** Texto sin espacios sobrantes, o `null` si queda vacío. */
const limpio = (texto: string | null): string | null => texto?.trim() || null;

/**
 * Referencia y banco del cheque. En un cobro directo todo medio distinto del efectivo lleva referencia (§24.8-E) y un
 * cheque lleva su número (la referencia) y su banco; en un depósito o una nota ya los respalda Bancos.
 * @throws DatoDeCobroFaltante
 */
export function exigirDatosDelMedio(forma: FormaQueSeRegistra, datos: DatosDelMedio): DatosDelMedio {
  const referencia = limpio(datos.referencia);
  const banco = limpio(datos.bancoDelCheque);
  if (forma === 'directo') exigirLosDatosDelDirecto({ medio: datos.medio, referencia, bancoDelCheque: banco });
  return { medio: datos.medio, referencia, bancoDelCheque: datos.medio === 'cheque' ? banco : null };
}

function exigirLosDatosDelDirecto({ medio, referencia, bancoDelCheque }: DatosDelMedio): void {
  if (medio !== 'efectivo' && referencia === null) {
    throw new DatoDeCobroFaltante('referencia', 'Escriba la referencia del cheque, la transferencia o la tarjeta.');
  }
  if (medio === 'cheque' && bancoDelCheque === null) {
    throw new DatoDeCobroFaltante('bancoDelCheque', 'Escriba el banco del cheque.');
  }
}
