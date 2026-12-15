import type { Ciclo } from '../../../dominio/ciclo.js';
import { aDiezmilesimas } from '../../../dominio/dosis.js';
import { escalar } from '../../../dominio/medicion-de-cosecha.js';
import {
  produccionEnEquivalentes,
  type CoproductoParaEquivalentes,
  type ProduccionEnEquivalentes,
} from '../../../dominio/produccion-en-equivalentes.js';
import type { CoproductoDelCiclo, ProductoParaCosechar } from '../../puertos/cosechas.js';

interface Entrada {
  ciclo: Ciclo;
  /** El principal del cultivo para el destino del ciclo y sus coproductos. */
  principal: ProductoParaCosechar | null;
  coproductos: readonly ProductoParaCosechar[];
  /** Lo ya cosechado del principal, en la unidad base con cuatro decimales. */
  cosechadoDelPrincipal: string;
  /** Lo que el ciclo espera y lleva cosechado de sus coproductos. */
  delCiclo: readonly CoproductoDelCiclo[];
}

function coproductosParaEquivalentes(entrada: Entrada): CoproductoParaEquivalentes[] {
  return entrada.coproductos.flatMap((coproducto) => {
    if (coproducto.precioDeReferencia === null) return [];
    const delCiclo = entrada.delCiclo.find((fila) => fila.articuloId === coproducto.articuloId);
    return [
      {
        precioMicro: escalar(coproducto.precioDeReferencia, 6),
        esperado: delCiclo?.esperado ? aDiezmilesimas(delCiclo.esperado) : null,
        cosechado: aDiezmilesimas(delCiclo?.cosechado ?? '0'),
      },
    ];
  });
}

/**
 * La producción esperada y la cosechada del ciclo en equivalentes del principal (principal más coproductos por su precio
 * relativo). Sin el precio del principal los coproductos no se pueden medir y no cuentan.
 */
export function produccionDelCiclo(entrada: Entrada): ProduccionEnEquivalentes {
  const precioDelPrincipal = entrada.principal?.precioDeReferencia ?? null;
  const esperada = entrada.ciclo.instantanea().produccionEsperada;
  return produccionEnEquivalentes({
    principal: {
      esperada: esperada === null ? null : aDiezmilesimas(esperada),
      cosechada: aDiezmilesimas(entrada.cosechadoDelPrincipal),
      precioMicro: precioDelPrincipal === null ? 0n : escalar(precioDelPrincipal, 6),
    },
    coproductos: precioDelPrincipal === null ? [] : coproductosParaEquivalentes(entrada),
  });
}
