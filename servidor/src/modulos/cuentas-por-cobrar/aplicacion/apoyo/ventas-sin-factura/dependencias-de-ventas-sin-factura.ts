import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { rangoDelMes, ventasSinFacturaDe, type VentaSinFactura } from '../../../dominio/ventas-sin-factura.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { veTodasLasCajas } from '../numeraciones/dependencias-de-numeraciones.js';
import type { ModulosDeLaCertificacion } from '../../puertos/puertos-de-formas-con-certificador.js';
import type { AjustesSinFactura } from '../../puertos/puertos-de-ventas-sin-factura.js';

export interface DependenciasDeVentasSinFactura {
  guardia: GuardiaDeFunciones;
  modulos: ModulosDeLaCertificacion;
  ajustes: AjustesSinFactura;
  publicadorDeEventos: PublicadorEventos;
  reloj: Reloj;
}

/**
 * Lo del mes, dentro de la unidad de trabajo del caso de uso. Es de toda la empresa: lo pide quien ve todas las cajas.
 * @throws AccesoDenegado si no las ve; RecursoNoEncontrado si la cuenta no certifica.
 */
export async function ventasDelMes(
  { modulos, ajustes }: DependenciasDeVentasSinFactura,
  operador: Operador,
  mes: string,
): Promise<VentaSinFactura[]> {
  await modulos.exigirActivos(operador);
  if (!veTodasLasCajas(operador)) {
    throw new AccesoDenegado('El ajuste de fin de mes es de toda la empresa: hace falta ver todas las cajas.');
  }
  return ventasSinFacturaDe(await ajustes.lineasSinFactura(rangoDelMes(mes)));
}
