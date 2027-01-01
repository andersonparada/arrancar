import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { sumarEn, type Meses } from './acumulado.js';
import type { DatosDelReporte, RubroDelReporte } from './entrada.js';
import { motivoSinComparar } from './fuentes.js';
import type { BolsaSinRubro, Reparto } from './reparto.js';
import type { FilaDelReporte, RealDeFila, RealSinRubro } from './salida.js';

interface Contexto {
  datos: DatosDelReporte;
  meses: Meses;
  reparto: Reparto;
}

function presupuestoDe(rubroId: string, { datos, meses }: Contexto) {
  const porMes = new Map<string, number>();
  let original = 0;
  let vigente = 0;
  const suyos = datos.renglones.filter((r) => r.rubroId === rubroId && meses.lista.includes(r.mes));
  for (const renglon of suyos) {
    sumarEn(porMes, renglon.mes, renglon.vigenteCentavos);
    original += renglon.originalCentavos;
    vigente += renglon.vigenteCentavos;
  }
  return { porMes, original, vigente, renglones: suyos.length };
}

const sumaDe = (porMes: ReadonlyMap<string, number>) => [...porMes.values()].reduce((suma, monto) => suma + monto, 0);

/** Con Órdenes de compra, la fila lleva lo pedido en total y en cada mes; sin ellas, queda como estaba. */
function conPedido(real: RealDeFila, porMes: ReadonlyMap<string, number>, { datos }: Contexto): RealDeFila {
  if (!datos.pedido) return real;
  return {
    ...real,
    pedido: deCentavos(sumaDe(porMes)),
    porMes: real.porMes.map((mes) => ({ ...mes, pedido: deCentavos(porMes.get(mes.mes) ?? 0) })),
  };
}

const SIN_PEDIDO: ReadonlyMap<string, number> = new Map();

/** La fila de un rubro, o `null` si no tiene nada presupuestado, real ni pedido que mostrar. */
export function filaDeRubro(rubro: RubroDelReporte, contexto: Contexto): FilaDelReporte | null {
  const { meses, reparto, datos } = contexto;
  const plan = presupuestoDe(rubro.id, contexto);
  const acumulado = reparto.de(rubro.id);
  const pendiente = reparto.pendiente.get(rubro.id) ?? 0;
  const pedido = reparto.pedido.get(rubro.id) ?? SIN_PEDIDO;
  if (plan.renglones === 0 && acumulado.vacio && pendiente === 0 && pedido.size === 0) return null;
  const motivo = motivoSinComparar(rubro, datos.fuentes);
  const disponible = plan.vigente - acumulado.total(meses) - pendiente - sumaDe(pedido);
  return {
    rubroId: rubro.id,
    nombre: rubro.nombre,
    grupo: rubro.grupo,
    motivoSinComparar: motivo,
    original: deCentavos(plan.original),
    vigente: deCentavos(plan.vigente),
    ...conPedido(acumulado.aSalida(meses, plan.porMes, motivo === null), pedido, contexto),
    facturadoSinContabilizar: deCentavos(pendiente),
    disponible: motivo === null ? deCentavos(disponible) : null,
  };
}

const sinNada = ({ acumulado, facturadoSinContabilizar, pedido }: BolsaSinRubro) =>
  acumulado.vacio && facturadoSinContabilizar === 0 && pedido.size === 0;

export function filaSinRubro(bolsa: BolsaSinRubro | undefined, contexto: Contexto): RealSinRubro | null {
  const { meses } = contexto;
  if (!bolsa || sinNada(bolsa)) return null;
  return {
    ...conPedido(bolsa.acumulado.aSalida(meses, new Map(), true), bolsa.pedido, contexto),
    facturadoSinContabilizar: deCentavos(bolsa.facturadoSinContabilizar),
    detalle: [...bolsa.detalle]
      .filter(([, parte]) => !parte.acumulado.vacio)
      .map(([id, { nombre, acumulado }]) => ({ id, nombre, monto: deCentavos(acumulado.total(meses)) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre)),
    detalleOculto: false,
  };
}
