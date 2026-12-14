import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { RenglonDePresupuesto, type ContextoDeRenglon } from './renglon-de-presupuesto.js';

/** La parte del área del origen que pasó al ciclo nuevo, en centésimas de m². */
export interface ProporcionDeArea {
  trasladadaCentesimas: number;
  delOrigenCentesimas: number;
}

/** Un entero multiplicado por la proporción y redondeado (mitad hacia arriba). */
function escalar(valor: bigint, { trasladadaCentesimas, delOrigenCentesimas }: ProporcionDeArea): bigint {
  const denominador = BigInt(delOrigenCentesimas);
  if (denominador === 0n) return 0n;
  return (valor * BigInt(trasladadaCentesimas) * 2n + denominador) / (denominador * 2n);
}

/** Una cantidad decimal (hasta 4 decimales) como entero a esa escala. */
function cantidadAEntero(texto: string): bigint {
  const [enteros = '0', fraccion = ''] = texto.split('.');
  return BigInt(enteros + fraccion.padEnd(4, '0'));
}

function cantidadATexto(valor: bigint): string {
  const digitos = valor.toString().padStart(5, '0');
  return `${digitos.slice(0, -4)}.${digitos.slice(-4)}`;
}

interface Entrada {
  fechaDeLaDivision: string;
  proporcion: ProporcionDeArea;
  contexto: ContextoDeRenglon;
}

/** La copia proporcional de un renglón, o `null` si es de un mes anterior a la división o queda en cero. */
function copiaDe(renglon: RenglonDePresupuesto, entrada: Entrada): RenglonDePresupuesto | null {
  const { id, empresaId, cicloId, localidadId, montoCentavos, ...datos } = renglon.instantanea();
  if (datos.mes < `${entrada.fechaDeLaDivision.slice(0, 7)}-01`) return null;
  const conCantidad = datos.cantidad !== null && datos.costoUnitario !== null;
  const cantidad = datos.cantidad === null ? 0n : escalar(cantidadAEntero(datos.cantidad), entrada.proporcion);
  const centavos = escalar(BigInt(montoCentavos), entrada.proporcion);
  if (conCantidad ? cantidad === 0n : centavos === 0n) return null;
  return RenglonDePresupuesto.crear(entrada.contexto, {
    ...datos,
    cantidad: cantidad === 0n ? null : cantidadATexto(cantidad),
    monto: conCantidad ? null : deCentavos(Number(centavos)),
  });
}

/**
 * Los renglones del presupuesto del origen que pasan al ciclo nuevo al dividirlo: solo los del mes de la división en
 * adelante, con la cantidad (o el monto, si no hay cantidad y costo unitario) multiplicada por el área que pasó entre
 * el área del origen, redondeada de mitad hacia arriba. Un renglón que queda en cero no se copia. El origen no cambia.
 */
export function presupuestoProporcional(
  renglonesDelOrigen: readonly RenglonDePresupuesto[],
  entrada: Entrada,
): RenglonDePresupuesto[] {
  return renglonesDelOrigen
    .map((renglon) => copiaDe(renglon, entrada))
    .filter((copia): copia is RenglonDePresupuesto => copia !== null);
}
