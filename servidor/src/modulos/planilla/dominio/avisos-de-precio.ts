import type { FormaDePagoDeLabor } from './datos-de-labor.js';
import { enDiezmilesimas } from './reglas-de-precio.js';

export interface AvisoDeLabor {
  codigo: string;
  mensaje: string;
}

/** Lo de la forma que decide cómo se compara su precio con el mínimo del día. */
export interface FormaQueSeCompara {
  forma: FormaDePagoDeLabor;
  unidad: string | null;
  seSumaAlDia: boolean;
}

export interface PrecioContraElMinimo extends FormaQueSeCompara {
  precio: string;
  /** El mínimo diario de la ley, con dos decimales. */
  minimoDiario: string;
}

const HORAS_DEL_DIA = 8n;

/** ¿El precio por día o por hora queda bajo el mínimo del día? A destajo depende de cuánto se haga. */
export function noAlcanzaElMinimo({ forma, precio, minimoDiario }: PrecioContraElMinimo): boolean {
  if (forma === 'destajo') return false;
  const porDia = enDiezmilesimas(precio) * (forma === 'hora' ? HORAS_DEL_DIA : 1n);
  return porDia < enDiezmilesimas(minimoDiario);
}

/** Cuántas unidades hacen el mínimo de un día, hacia arriba. */
export function unidadesParaElMinimo(precio: string, minimoDiario: string): bigint {
  const valor = enDiezmilesimas(precio);
  return (enDiezmilesimas(minimoDiario) + valor - 1n) / valor;
}

const enPalabras = (unidad: string, cuantas: bigint) => {
  if (unidad.includes(' ')) return `unidades («${unidad}»)`;
  if (cuantas === 1n) return unidad;
  return /[aeiouáéíóú]$/i.test(unidad) ? `${unidad}s` : `${unidad}es`;
};

/** El precio para leer: al menos dos decimales. */
const enQuetzales = (precio: string) => {
  const [entero, decimales = ''] = precio.split('.');
  return `Q${entero}.${decimales.replace(/0+$/, '').padEnd(2, '0')}`;
};

/** Lo que conviene saber de un precio frente al mínimo; nunca impide guardarlo (§5.3). */
export function avisoDelMinimo(datos: PrecioContraElMinimo): AvisoDeLabor | null {
  if (datos.forma === 'destajo') {
    if (datos.seSumaAlDia || datos.unidad === null) return null;
    const cuantas = unidadesParaElMinimo(datos.precio, datos.minimoDiario);
    return {
      codigo: 'unidades_para_el_minimo',
      mensaje: `Con este precio hacen falta ${cuantas} ${enPalabras(datos.unidad, cuantas)} para llegar al mínimo del día (${enQuetzales(datos.minimoDiario)} ÷ ${enQuetzales(datos.precio)}).`,
    };
  }
  if (!noAlcanzaElMinimo(datos)) return null;
  return {
    codigo: 'precio_bajo_el_minimo',
    mensaje: `El precio queda bajo el salario mínimo del día (${enQuetzales(datos.minimoDiario)}).`,
  };
}

export const AVISO_DE_REBAJA_SIN_ACUERDO: AvisoDeLabor = {
  codigo: 'rebaja_sin_acuerdo_firmado',
  mensaje: 'Anotó una rebaja sin fecha de acuerdo firmado: conviene tener la constancia con las personas.',
};
