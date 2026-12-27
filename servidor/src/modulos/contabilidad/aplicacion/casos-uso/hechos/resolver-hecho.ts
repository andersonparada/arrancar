import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import {
  CODIGO_DE_ANTICIPO_DE_APERTURA,
  CODIGO_DE_LO_RECOGIDO_POR_REVISAR,
  CODIGO_DE_LO_NO_LIQUIDADO_SIN_REGLA,
  CODIGO_SIN_REGLA,
  HechoNoSeResuelveAMano,
} from '../../../dominio/hechos/errores-de-hechos.js';
import { RESUELTO_A_MANO } from '../../../dominio/hechos/estado-de-hecho.js';
import type { HechoGuardado, RepositorioDeHechos } from '../../puertos/puertos-de-hechos.js';

export const RECURSO_DE_HECHOS = 'contabilidad.hechos';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  hechos: RepositorioDeHechos;
}

/** Los pendientes que no tienen otra salida que la partida del contador. */
const CODIGOS_A_MANO: Array<string | null> = [
  CODIGO_DE_ANTICIPO_DE_APERTURA,
  CODIGO_DE_LO_RECOGIDO_POR_REVISAR,
  CODIGO_SIN_REGLA,
  CODIGO_DE_LO_NO_LIQUIDADO_SIN_REGLA,
];

const seResuelveAMano = ({ estado, errorCodigo }: HechoGuardado) =>
  estado === 'con_error' && CODIGOS_A_MANO.includes(errorCodigo);

interface Resolucion {
  eventoId: string;
  motivo: string;
  /** El número de la partida con que se atendió, si el contador lo anota. */
  partida?: string | undefined;
}

const conLaPartida = ({ motivo, partida }: Omit<Resolucion, 'eventoId'>) =>
  partida ? `${motivo} (partida ${partida})` : motivo;

/**
 * Marca resuelto, con motivo, un pendiente que el contador ya atendió con su partida manual (o que no la necesita): el
 * hecho queda sin partida con ese motivo a la vista, y en la auditoría como `descartar`.
 */
export class ResolverHecho {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado o HechoNoSeResuelveAMano. */
  ejecutar(operador: Operador, { eventoId, ...resolucion }: Resolucion): Promise<void> {
    const { unidadDeTrabajo, hechos, auditoria } = this.dependencias;
    const motivo = conLaPartida(resolucion);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await hechos.bloquearContabilizacion();
      const previo = await hechos.buscarBloqueando(eventoId);
      if (!previo) throw new RecursoNoEncontrado('El hecho');
      if (!seResuelveAMano(previo)) throw new HechoNoSeResuelveAMano();
      const { nombre, fechaDelHecho } = previo;
      const errorDetalle = `${RESUELTO_A_MANO}${motivo}`.slice(0, 500);
      await hechos.resolver({ eventoId, nombre, fechaDelHecho, estado: 'sin_partida', errorDetalle });
      await auditoria.registrar({
        recurso: RECURSO_DE_HECHOS,
        registroId: eventoId,
        accion: 'descartar',
        anterior: previo,
        motivo,
      });
    });
  }
}
