import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { sumarEn, type Meses } from './acumulado.js';
import type { DatosDelReporte, RubroDelReporte } from './entrada.js';
import { motivoSinComparar } from './fuentes.js';
import type { BolsaSinRubro, Reparto } from './reparto.js';
import type { FilaDelReporte, RealSinRubro } from './salida.js';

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

/** La fila de un rubro, o `null` si no tiene nada presupuestado ni real que mostrar. */
export function filaDeRubro(rubro: RubroDelReporte, contexto: Contexto): FilaDelReporte | null {
  const { meses, reparto, datos } = contexto;
  const plan = presupuestoDe(rubro.id, contexto);
  const acumulado = reparto.de(rubro.id);
  const pendiente = reparto.pendiente.get(rubro.id) ?? 0;
  if (plan.renglones === 0 && acumulado.vacio && pendiente === 0) return null;
  const motivo = motivoSinComparar(rubro, datos.fuentes);
  const disponible = plan.vigente - acumulado.total(meses) - pendiente;
  return {
    rubroId: rubro.id,
    nombre: rubro.nombre,
    grupo: rubro.grupo,
    motivoSinComparar: motivo,
    original: deCentavos(plan.original),
    vigente: deCentavos(plan.vigente),
    ...acumulado.aSalida(meses, plan.porMes, motivo === null),
    facturadoSinContabilizar: deCentavos(pendiente),
    disponible: motivo === null ? deCentavos(disponible) : null,
  };
}

export function filaSinRubro(bolsa: BolsaSinRubro | undefined, meses: Meses): RealSinRubro | null {
  if (!bolsa || (bolsa.acumulado.vacio && bolsa.facturadoSinContabilizar === 0)) return null;
  return {
    ...bolsa.acumulado.aSalida(meses, new Map(), true),
    facturadoSinContabilizar: deCentavos(bolsa.facturadoSinContabilizar),
    detalle: [...bolsa.detalle]
      .filter(([, parte]) => !parte.acumulado.vacio)
      .map(([id, { nombre, acumulado }]) => ({ id, nombre, monto: deCentavos(acumulado.total(meses)) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre)),
    detalleOculto: false,
  };
}
