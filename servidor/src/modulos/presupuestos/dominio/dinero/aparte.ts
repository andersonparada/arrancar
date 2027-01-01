/** Lo que acompaña a los meses sin sumarse: las marcas vigentes, las siembras y los avisos. */
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DatosDelDinero } from './entrada.js';
import type { AvisoDeImpuestos } from './impuestos.js';
import type { DineroPorMesDto, SeguimientoDto, SiembraDto } from './salida.js';

function seguimientosDe({ seguimientos, renglones, rubros }: DatosDelDinero): SeguimientoDto[] {
  const nombres = new Map(rubros.map((rubro) => [rubro.id, rubro.nombre]));
  const rubroDe = new Map(renglones.map((r) => [r.id, nombres.get(r.rubroId) ?? '']));
  return seguimientos.map(({ id, renglonId, accion, centavos, mesOrigen, mesNuevo }) => ({
    id,
    renglonId,
    rubro: rubroDe.get(renglonId) ?? '',
    accion,
    monto: deCentavos(centavos),
    mesOrigen,
    mesNuevo,
  }));
}

function siembrasDe({ aportes }: DatosDelDinero): DineroPorMesDto['siembras'] {
  const conSiembras = aportes.find((a) => a.siembras);
  if (!conSiembras?.siembras?.length) return null;
  const siembras: SiembraDto[] = conSiembras.siembras.map((s) => ({
    nombre: s.nombre,
    presupuestado: s.presupuestadoCentavos === null ? null : deCentavos(s.presupuestadoCentavos),
    gastado: deCentavos(s.gastadoCentavos),
    porMes: s.porMes.map(({ mes, centavos }) => ({ mes, monto: deCentavos(centavos) })),
    fechaDeCosecha: s.fechaDeCosecha,
    cantidadEsperada: s.cantidadEsperada,
  }));
  return { soloLasQueVe: conSiembras.incompleto ?? false, siembras };
}

/** Un impuesto anotado a mano junto a uno calculado se contaría dos veces. */
const hayImpuestoAnotadoAMano = ({ rubros, renglones }: DatosDelDinero) =>
  rubros.some(
    (rubro) =>
      rubro.mide === 'solo_dinero' &&
      /\b(iva|isr|ict)\b/i.test(rubro.nombre) &&
      renglones.some((renglon) => renglon.rubroId === rubro.id),
  );

function avisosDe(datos: DatosDelDinero, deImpuestos: readonly AvisoDeImpuestos[]): string[] {
  const avisos: string[] = [...deImpuestos, ...(datos.avisosDeLoPedido ?? [])];
  if (datos.parametros.calcularImpuestos && !datos.impuestos) avisos.push('impuestos_a_mano');
  if (datos.parametros.calcularImpuestos && datos.impuestos && hayImpuestoAnotadoAMano(datos))
    avisos.push('impuesto_anotado_a_mano');
  if (datos.renglones.length === 0) avisos.push('sin_presupuesto_principal');
  return avisos;
}

export function loAparte(datos: DatosDelDinero, avisosDeImpuestos: readonly AvisoDeImpuestos[]) {
  return {
    seguimientos: seguimientosDe(datos),
    siembras: siembrasDe(datos),
    avisos: avisosDe(datos, avisosDeImpuestos),
    // Las siembras que no se ven no quitan dinero del total.
    incompleto: datos.aportes.some((a) => a.incompleto && !a.siembras),
  };
}
