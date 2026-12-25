import { z } from 'zod';
import type { DefinicionConfiguracion } from '../../modulos-sistema/definicion-modulo.js';
import type { ControlDeVariable, ValorDeOpcion } from './dto/variable.dto.js';

type Esquema = z.core.$ZodType;

/** Quita lo que envuelve al tipo de verdad: opcional, nulo, predeterminado o una transformación. */
function esquemaBase(esquema: Esquema): Esquema {
  if (esquema instanceof z.ZodOptional || esquema instanceof z.ZodNullable) return esquemaBase(esquema.unwrap());
  if (esquema instanceof z.ZodDefault) return esquemaBase(esquema.unwrap());
  if (esquema instanceof z.ZodPipe) return esquemaBase(esquema.in);
  return esquema;
}

/** Los valores posibles si el esquema es una lista cerrada (enumeración o literales); si no, `null`. */
function valoresFijos(esquema: Esquema): ValorDeOpcion[] | null {
  if (esquema instanceof z.ZodEnum) return esquema.options as ValorDeOpcion[];
  if (esquema instanceof z.ZodLiteral) return [...esquema.values] as ValorDeOpcion[];
  if (!(esquema instanceof z.ZodUnion)) return null;
  const partes = esquema.options.map(valoresFijos);
  return partes.every((parte) => parte !== null) ? partes.flat() : null;
}

const TIPOS_SIMPLES = [
  [z.ZodBoolean, 'si_no'],
  [z.ZodNumber, 'numero'],
  [z.ZodString, 'texto'],
  [z.ZodISODate, 'fecha'],
] as const;

/** Con qué control se edita la variable y, si sus opciones son fijas, cuáles son: todo sale de su esquema Zod. */
export function controlDeLaVariable({ esquema, etiquetas }: DefinicionConfiguracion): ControlDeVariable {
  const base = esquemaBase(esquema);
  const nombrar = (valores: ValorDeOpcion[]) =>
    valores.map((valor) => ({ valor, etiqueta: etiquetas?.[String(valor)] ?? String(valor) }));
  const fijos = valoresFijos(base);
  if (fijos) return { tipo: 'opcion', opciones: nombrar(fijos) };
  const deLaLista = base instanceof z.ZodArray ? valoresFijos(esquemaBase(base.element)) : null;
  if (deLaLista) return { tipo: 'opciones', opciones: nombrar(deLaLista) };
  return { tipo: TIPOS_SIMPLES.find(([clase]) => base instanceof clase)?.[1] ?? 'otro' };
}
