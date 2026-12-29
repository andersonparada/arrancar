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

function sinIvaPorRenglon(pendientes: readonly PendienteDeRespuestaDto[]): Map<string, number> {
  const porRenglon = new Map<string, number>();
  for (const { renglonId, sinIva } of pendientes)
    porRenglon.set(renglonId, (porRenglon.get(renglonId) ?? 0) + aCentavos(sinIva));
  return porRenglon;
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
      const atrasado = sinIvaPorRenglon(dinero[lista]);
      for (const [renglonId, centavos] of atrasado) {
        await marcar.enCurso({ renglonId, accion: 'quitar', monto: deCentavos(centavos) }, datos);
      }
      return { quitados: atrasado.size };
    });
  }
}
