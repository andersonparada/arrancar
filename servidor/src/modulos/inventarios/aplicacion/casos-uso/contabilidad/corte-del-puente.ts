import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CargaInicial } from '../../puertos/entorno-del-kardex.js';
import type { FechaDeInicioContable } from '../../puertos/fecha-de-inicio-contable.js';
import type { CorteDelPuente } from '../../puertos/lecturas-para-contabilidad.js';

export interface PedidoDeCorte {
  fecha: string;
  comprasReversadasDespues?: string[];
}

/** Lo que decide qué compras cuentan al corte, también las anuladas que aún estaban en el mayor (CT-ORI-h). */
export async function corteDelPuente(
  { carga, inicioContable }: { carga: CargaInicial; inicioContable: FechaDeInicioContable },
  operador: Operador,
  { fecha: alCorte, comprasReversadasDespues }: PedidoDeCorte,
): Promise<CorteDelPuente> {
  const { fechaDeInicio } = await carga.obtener(operador);
  const contable = await inicioContable.obtener(operador);
  const base = { alCorte, fechaDeInicio, comprasReversadasDespues };
  return contable ? { ...base, inicioContable: contable } : base;
}
