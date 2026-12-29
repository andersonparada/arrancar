import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { armarDineroPorMes } from '../../../dominio/dinero/armar-dinero.js';
import type { PendienteDeRespuestaDto } from '../../../dominio/dinero/salida.js';
import type { DependenciasDeMarcas, MarcarPrevisto } from './marcar-previsto.js';

export type ListaDeAtrasados = 'porResponder' | 'sinConfirmar';

export interface PedidoDeQuitar {
  lista: ListaDeAtrasados;
  permisos: ReadonlySet<string>;
}

/** Lo de cada renglón y mes, sin IVA. */
function porRenglonYMes(pendientes: readonly PendienteDeRespuestaDto[]) {
  const sumas = new Map<string, { renglonId: string; mes: string; centavos: number }>();
  for (const { renglonId, mes, sinIva } of pendientes) {
    const clave = `${renglonId}|${mes}`;
    const centavos = (sumas.get(clave)?.centavos ?? 0) + aCentavos(sinIva);
    sumas.set(clave, { renglonId, mes, centavos });
  }
  return [...sumas.values()];
}

export class QuitarAtrasados {
  constructor(private readonly dependencias: DependenciasDeMarcas & { marcar: MarcarPrevisto }) {}

  /** «Quitar todos» de una de las dos listas de lo atrasado, en una sola transacción. */
  ejecutar(operador: Operador, { lista, permisos }: PedidoDeQuitar): Promise<{ quitados: number }> {
    const { unidadDeTrabajo, repositorio, lector, marcar } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.tomarTurno(operador.empresaId);
      const datos = await lector.leer(operador, { meses: 1, permisos });
      const dinero = armarDineroPorMes(datos);
      // Solo lo atrasado: lo que del mismo renglón ya se movió a un mes posterior se sigue esperando.
      const atrasado = porRenglonYMes(dinero[lista]);
      for (const { renglonId, mes, centavos } of atrasado) {
        await marcar.enCurso({ renglonId, mes, accion: 'quitar', monto: deCentavos(centavos) }, datos);
      }
      return { quitados: new Set(atrasado.map(({ renglonId }) => renglonId)).size };
    });
  }
}
