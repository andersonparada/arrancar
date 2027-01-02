import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DineroMovidoPorCompra,
  RevisionDeSalidaParaCompra,
} from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { EfectivoGuardadoInsuficiente } from '../../../dominio/salidas/errores-de-salidas.js';
import { exigirPermisoDeSacar } from '../salidas-de-valores/exigir-permiso-de-sacar.js';
import type { DependenciasDeCompras } from './dependencias-de-entradas.js';
import { fechaParaMover } from './fecha-del-dinero.js';

/**
 * Lo que decide una salida antes de escribirla, con el candado del dinero ya puesto. El saldo va de último: así un
 * rechazo no sirve para averiguar cuánto hay.
 * @throws AccesoDenegado, MesDeSalidaCerrado, EfectivoGuardadoInsuficiente
 */
export async function prepararSalidaDeCompra(
  dependencias: DependenciasDeCompras,
  operador: Operador,
  pedido: RevisionDeSalidaParaCompra,
): Promise<DineroMovidoPorCompra & { fecha: string }> {
  const { fecha: real, montoCentavos, reemplazaAPagoId, apartadoCentavos } = pedido;
  await exigirPermisoDeSacar(dependencias.permisosDeUsuario, operador);
  const { fecha, hoy, causa } = await fechaParaMover(dependencias, operador, pedido);
  const menor = await dependencias.dinero.menorSaldo(fecha, hoy, reemplazaAPagoId);
  if (montoCentavos + apartadoCentavos > menor) throw new EfectivoGuardadoInsuficiente();
  const ajustes = await dependencias.ajustesDeConteo.desde(real);
  const faltanteAjustado = ajustes.some(({ tipo }) => tipo === 'faltante');
  return { fecha, causa, faltanteAjustado, avisos: [] };
}
