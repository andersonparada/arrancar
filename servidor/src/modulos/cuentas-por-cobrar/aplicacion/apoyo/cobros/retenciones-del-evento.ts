import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RetencionDeCobroRegistrada } from '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { RetencionPorAplicar } from '../../../dominio/cobros/lineas-del-cobro.js';
import type { RetencionesDelLibro } from '../../puertos/puertos-de-cobros.js';

export const impuestoDeLaRegla = (regla: string): 'iva' | 'isr' => (regla.startsWith('isr') ? 'isr' : 'iva');

/** Las retenciones como van en el evento del cobro: con su impuesto y la fecha desde la que cuentan. */
export async function retencionesDelEvento(
  libro: Pick<RetencionesDelLibro, 'reglasDe'>,
  operador: Operador,
  retenciones: ReadonlyArray<RetencionPorAplicar & { fecha: string }>,
): Promise<RetencionDeCobroRegistrada[]> {
  if (retenciones.length === 0) return [];
  const ids = retenciones.map(({ retencionId }) => retencionId);
  const reglas = await libro.reglasDe(operador, ids);
  return retenciones.map(({ retencionId, ...linea }) => {
    const regla = reglas.get(retencionId);
    const impuesto = regla && impuestoDeLaRegla(regla);
    return { retencionRecibidaId: retencionId, ...linea, ...(impuesto && { impuesto }) };
  });
}
