import type { RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import {
  limiteDeVencidos,
  revisionDeCierreDeVentasYCobros,
} from '../../../dominio/saldos-iniciales/revision-de-cierre.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-funciones.js';
import type { ConsultasDeLaCarga } from '../../puertos/puertos-de-saldos-iniciales.js';

export interface DependenciasDeRevisarLaCarga {
  funciones: FuncionesDeLaEmpresa;
  consultas: ConsultasDeLaCarga;
}

/**
 * Los turnos abiertos antes de la fecha de inicio (con la caja encendida) y los saldos iniciales de clientes (con la cartera encendida); `null` si
 * ninguna de las dos está encendida.
 */
export async function revisarLaCarga(
  { funciones, consultas }: DependenciasDeRevisarLaCarga,
  fechaDeInicio: string,
): Promise<RevisionDeCierreDeModulo | null> {
  const activas = await funciones.leer();
  if (!activas || (!activas.cartera && !activas.caja)) return null;
  const saldos = activas.cartera
    ? {
        clientes: await consultas.sumasPorCliente(),
        vencidos: await consultas.vencidosAntesDe(limiteDeVencidos(fechaDeInicio)),
        ventasPagadas: await consultas.ventasPagadasAntesDe(fechaDeInicio),
      }
    : null;
  const turnosAbiertos = activas.caja ? await consultas.turnosAbiertos(fechaDeInicio) : null;
  return revisionDeCierreDeVentasYCobros({ fechaDeInicio, saldos, turnosAbiertos });
}
