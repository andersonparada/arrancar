import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { ComparadoEn, TopeDeDiferencia } from '../../dominio/tope-de-diferencia.js';

/** Lo que dice la configuración de la empresa sobre el tope de una diferencia: su monto y contra qué se compara. */
export interface TopeConfigurado {
  centavos(contexto: ContextoEmpresa): Promise<number>;
  comparadoEn(contexto: ContextoEmpresa): Promise<ComparadoEn>;
}

/** El tope de la empresa listo para comparar con una diferencia, con el tipo del ajuste o del pago (U-1). */
export async function topeDeLaEmpresa(
  configurado: TopeConfigurado,
  operador: ContextoEmpresa,
  tipoDeCambio: string,
): Promise<TopeDeDiferencia> {
  const topeEnQuetzalesCentavos = await configurado.centavos(operador);
  return { topeEnQuetzalesCentavos, tipoDeCambio, comparadoEn: await configurado.comparadoEn(operador) };
}
