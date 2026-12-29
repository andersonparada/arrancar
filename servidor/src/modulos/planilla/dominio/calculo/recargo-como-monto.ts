import { esDeDiaComun } from '../dias-comunes-en-descanso.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { NovedadValuada } from './valuacion.js';

/**
 * Lo que suma cada fecha a la base de la semana: los complementos y, en un asueto cuyo día ya se pagó como común, el
 * salario extraordinario anotado como monto en esa fecha. Es el recargo que faltó (un asueto creado tarde, QA-17): así la
 * ordinaria y su complementaria dan el mismo séptimo que calcular todo junto con las horas con recargo.
 */
export function conRecargosComoMonto(
  complementos: ReadonlyMap<string, number>,
  valuadas: readonly NovedadValuada[],
  contexto: ContextoDeCalculo,
): ReadonlyMap<string, number> {
  const asuetos = new Set(contexto.entrada.asuetos.map(({ fecha }) => fecha));
  const conDiaComun = new Set(
    valuadas.filter(({ novedad }) => esDeDiaComun(novedad.clase)).map(({ novedad }) => novedad.fecha),
  );
  const porFecha = new Map(complementos);
  for (const { novedad, concepto, monto } of valuadas) {
    const { clase, fecha } = novedad;
    const esRecargo = clase === 'monto' && concepto.naturaleza === 'salario_extraordinario';
    if (esRecargo && asuetos.has(fecha) && conDiaComun.has(fecha))
      porFecha.set(fecha, (porFecha.get(fecha) ?? 0) + monto);
  }
  return porFecha;
}
