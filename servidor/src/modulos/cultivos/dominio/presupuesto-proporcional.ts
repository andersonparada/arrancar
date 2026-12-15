import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { montoDeCantidadYCosto, RenglonDePresupuesto, type ContextoDeRenglon } from './renglon-de-presupuesto.js';
import { cantidadAEntero, cantidadATexto, type RebajaDePresupuesto } from './rebaja-de-presupuesto.js';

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

/** Lo que se reparte de un renglón del origen entre él y el ciclo nuevo. */
export interface Reparticion {
  /** Cómo quedó el renglón del origen (no se modifica el recibido). */
  origen: RenglonDePresupuesto;
  /** Si el origen se queda sin nada, el renglón se borra. */
  eliminarOrigen: boolean;
  /** Lo que recibiría el ciclo nuevo si se copia: exactamente lo que se rebajó. */
  copia: RenglonDePresupuesto;
  rebaja: RebajaDePresupuesto;
}

interface Entrada {
  proporcion: ProporcionDeArea;
  /** El ciclo nuevo, dueño de las copias. */
  contexto: ContextoDeRenglon;
}

interface Partes {
  /** Lo que pasa: cantidad (a escala de 4 decimales) o `null`, y el monto en centavos. */
  pasaCantidad: bigint | null;
  pasaCentavos: number;
  quedaCantidad: bigint | null;
  quedaCentavos: number;
}

/** Las dos partes de un renglón con cantidad y costo unitario: la cantidad se parte y el monto se recalcula. */
function partesConCantidad(cantidad: string, costoUnitario: string, proporcion: ProporcionDeArea): Partes | null {
  const total = cantidadAEntero(cantidad);
  const pasa = escalar(total, proporcion);
  if (pasa === 0n) return null;
  const queda = total - pasa;
  const centavos = (valor: bigint) => (valor === 0n ? 0 : montoDeCantidadYCosto(cantidadATexto(valor), costoUnitario));
  return {
    pasaCantidad: pasa,
    pasaCentavos: centavos(pasa),
    quedaCantidad: queda,
    quedaCentavos: centavos(queda),
  };
}

/** Las dos partes de un renglón solo con monto: lo que queda es el original menos lo que pasa. */
function partesSoloMonto(montoCentavos: number, proporcion: ProporcionDeArea): Partes | null {
  const pasa = Number(escalar(BigInt(montoCentavos), proporcion));
  if (pasa === 0) return null;
  return { pasaCantidad: null, pasaCentavos: pasa, quedaCantidad: null, quedaCentavos: montoCentavos - pasa };
}

function partesDe(renglon: RenglonDePresupuesto, proporcion: ProporcionDeArea): Partes | null {
  const { cantidad, costoUnitario, montoCentavos } = renglon.instantanea();
  if (cantidad !== null && costoUnitario !== null) return partesConCantidad(cantidad, costoUnitario, proporcion);
  return partesSoloMonto(montoCentavos, proporcion);
}

/** El renglón del origen una vez rebajado, y si se queda sin nada. */
function origenRebajado(
  renglon: RenglonDePresupuesto,
  partes: Partes,
): { origen: RenglonDePresupuesto; vacio: boolean } {
  const propias = renglon.instantanea();
  const conCantidad = partes.quedaCantidad !== null;
  return {
    origen: RenglonDePresupuesto.reconstruir({
      ...propias,
      cantidad: partes.quedaCantidad === null ? propias.cantidad : cantidadATexto(partes.quedaCantidad),
      montoCentavos: partes.quedaCentavos,
    }),
    vacio: conCantidad ? partes.quedaCantidad === 0n : partes.quedaCentavos === 0,
  };
}

function reparticionDe(renglon: RenglonDePresupuesto, partes: Partes, entrada: Entrada): Reparticion {
  const { id, empresaId, cicloId, localidadId, montoCentavos, ...datos } = renglon.instantanea();
  const pasaCantidad = partes.pasaCantidad === null ? null : cantidadATexto(partes.pasaCantidad);
  const { origen, vacio } = origenRebajado(renglon, partes);
  return {
    origen,
    eliminarOrigen: vacio,
    copia: RenglonDePresupuesto.crear(entrada.contexto, {
      ...datos,
      cantidad: pasaCantidad,
      monto: pasaCantidad === null ? deCentavos(partes.pasaCentavos) : null,
    }),
    rebaja: {
      renglonId: id.valor,
      renglonNuevoId: null,
      datos: { ...datos },
      cantidadRebajada: pasaCantidad,
      montoRebajadoCentavos: montoCentavos - partes.quedaCentavos,
    },
  };
}

/**
 * Reparte todo el presupuesto del origen al dividir (`diseno-cultivos.md` §22.3, respuesta del 2026-12-14): cada
 * renglón, de cualquier mes, pierde la parte que pasó al ciclo nuevo (área trasladada ÷ área del origen, la misma del
 * costo) y esa parte es lo que recibiría el nuevo, así origen + nuevo = el original y la parte trasladada no cuenta dos
 * veces. Lo que queda en el origen es el original menos lo que pasa (no se redondea aparte); con cantidad y costo
 * unitario se parte la cantidad y el monto se recalcula (puede variar un centavo del total, el presupuesto no es
 * contable). Mitad hacia arriba; un renglón cuya parte queda en cero no se toca, y el que se queda sin nada se borra.
 */
export function repartirPresupuesto(
  renglonesDelOrigen: readonly RenglonDePresupuesto[],
  entrada: Entrada,
): Reparticion[] {
  const repartos: Reparticion[] = [];
  for (const renglon of renglonesDelOrigen) {
    const partes = partesDe(renglon, entrada.proporcion);
    if (partes) repartos.push(reparticionDe(renglon, partes, entrada));
  }
  return repartos;
}
