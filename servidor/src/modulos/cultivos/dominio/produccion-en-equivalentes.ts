import { aEquivalentesDelPrincipal } from './equivalentes-de-cosecha.js';

/** Un coproducto del cultivo con lo que el ciclo espera y lleva cosechado de él, en diezmilésimas de su unidad base. */
export interface CoproductoParaEquivalentes {
  /** El precio de referencia vigente del coproducto, en millonésimas. */
  precioMicro: bigint;
  /** Nulo si el ciclo no anotó su producción esperada. */
  esperado: bigint | null;
  cosechado: bigint;
}

export interface EntradaDeProduccionEnEquivalentes {
  principal: { esperada: bigint | null; cosechada: bigint; precioMicro: bigint };
  coproductos: readonly CoproductoParaEquivalentes[];
}

/** La producción del ciclo contada en unidades del principal, y qué producción esperada falta anotar. */
export interface ProduccionEnEquivalentes {
  /** Nula si falta la del principal o la de algún coproducto: el costo cae al acumulado a la fecha. */
  esperada: bigint | null;
  /** Lo ya cosechado del principal más lo de cada coproducto en equivalentes. */
  cosechada: bigint;
  faltaLaDelPrincipal: boolean;
  faltaLaDeUnCoproducto: boolean;
}

/**
 * Cuenta la producción esperada y la cosechada del ciclo en equivalentes del principal (respuesta del 2026-12-14, CU-7,
 * punto 4): el principal por su cantidad y cada coproducto por su precio relativo. Sin la esperada de alguno de ellos no hay
 * esperada total y el costo provisional usa lo acumulado a la fecha.
 */
export function produccionEnEquivalentes(entrada: EntradaDeProduccionEnEquivalentes): ProduccionEnEquivalentes {
  const { principal, coproductos } = entrada;
  const equivalente = (cantidad: bigint, { precioMicro }: CoproductoParaEquivalentes) =>
    aEquivalentesDelPrincipal(cantidad, precioMicro, principal.precioMicro);
  const cosechada = coproductos.reduce(
    (suma, coproducto) => suma + equivalente(coproducto.cosechado, coproducto),
    principal.cosechada,
  );
  const faltaLaDelPrincipal = principal.esperada === null;
  const faltaLaDeUnCoproducto = coproductos.some((coproducto) => coproducto.esperado === null);
  if (principal.esperada === null || faltaLaDeUnCoproducto)
    return { esperada: null, cosechada, faltaLaDelPrincipal, faltaLaDeUnCoproducto };
  const esperada = coproductos.reduce(
    (suma, coproducto) => suma + equivalente(coproducto.esperado ?? 0n, coproducto),
    principal.esperada,
  );
  return { esperada, cosechada, faltaLaDelPrincipal, faltaLaDeUnCoproducto };
}
