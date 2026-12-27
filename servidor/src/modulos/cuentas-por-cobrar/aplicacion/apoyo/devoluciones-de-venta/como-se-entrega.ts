import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import type { ComoSeEntregaDto } from '../../dto/devolucion-de-venta.dto.js';
import type { ConsultasMediosDePago } from '../../puertos/consultas-medios-de-pago.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { ConsultasDeTurnos } from '../../puertos/puertos-de-turnos.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';

export type DependenciasDeLaEntrega = DependenciasDeDevolverVenta & {
  consultasDeTurnos: Pick<ConsultasDeTurnos, 'obtener'>;
  consultasDeMedios: Pick<ConsultasMediosDePago, 'listar'>;
};

export interface EntregaPorMostrar {
  operador: Operador;
  venta: VentaPorDevolver;
  pagos: readonly PagoPorAnular[];
}

async function turnoAbierto({ turnos, consultasDeTurnos }: DependenciasDeLaEntrega, cajaId: string) {
  const abierto = await turnos.abiertoDeLaCaja(cajaId);
  if (!abierto) return null;
  const { id, responsableId, responsable } = await consultasDeTurnos.obtener(abierto.id.valor);
  return { id, responsableId, responsable };
}

/** Por Bancos solo sale lo de una venta sin turno, con cliente, cartera y Bancos. */
async function bancosPara(
  { bancos, banco, reloj }: DependenciasDeLaEntrega,
  { operador, venta }: EntregaPorMostrar,
  porBanco: boolean,
): Promise<ComoSeEntregaDto['bancos']> {
  if (!porBanco || !venta.clienteId || !(await bancos.estaActivo(operador))) return null;
  return banco.medios(operador, await reloj.hoy(operador));
}

/** Lo que la pantalla necesita para pedir cómo se entrega el dinero, con las mismas reglas que al registrarlo. */
export async function comoSeEntrega(
  dependencias: DependenciasDeLaEntrega,
  pedido: EntregaPorMostrar,
): Promise<ComoSeEntregaDto> {
  const { venta, pagos } = pedido;
  const funciones = await dependencias.paraVender.funciones();
  const deTurno = venta.claseDeCaja === 'con_turno' && (funciones?.caja ?? false);
  const medios = (await dependencias.consultasDeMedios.listar()).filter((medio) => medio.activo);
  return {
    deTurno,
    turno: deTurno ? await turnoAbierto(dependencias, venta.cajaId) : null,
    medios: medios.map(({ id, nombre, esEfectivo, claveDeSistema }) => ({
      ...{ id, nombre, esEfectivo, esCheque: claveDeSistema === 'cheque' },
    })),
    mediosDelPago: [...new Set(pagos.map((pago) => pago.medioId))],
    bancos: await bancosPara(dependencias, pedido, !deTurno && (funciones?.cartera ?? false)),
  };
}
