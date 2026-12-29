import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { loQueSePuede, type LoQueSePuede, type QuienMira } from '../../../dominio/solicitud/bandeja.js';
import { PERMISO_DE_RESOLVER } from '../../../dominio/solicitud/resolver.js';
import type { QuienesResuelven } from '../../puertos/quienes-resuelven.js';
import type { FilaDeLaBandeja, RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import type { Intento } from '../../puertos/repositorio-del-envio.js';
import type { PoliticaDeEnvio } from '../../puertos/servicios-del-envio.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: RepositorioDeBandeja;
  resuelven: QuienesResuelven;
  politica: Pick<PoliticaDeEnvio, 'minutosAntesDeReenviar'>;
}

export type FilaConAcciones = Omit<FilaDeLaBandeja, 'solicitadaPorId' | 'enviadaEn' | 'conexionDetenida'> & {
  puede: LoQueSePuede;
};

async function quienMira(operador: Operador, { resuelven, politica }: Dependencias): Promise<QuienMira> {
  return {
    usuarioId: operador.usuarioId,
    esSuperacceso: operador.esSuperacceso,
    conPermisoDeResolver: await resuelven.conElPermiso(operador.empresaId, PERMISO_DE_RESOLVER),
    margenEnMinutos: await politica.minutosAntesDeReenviar(operador),
  };
}

function conAcciones(fila: FilaDeLaBandeja, quien: QuienMira): FilaConAcciones {
  const { solicitadaPorId: _quien, enviadaEn: _enviada, conexionDetenida: _detenida, ...visible } = fila;
  return { ...visible, puede: loQueSePuede(fila, quien) };
}

export class ListarSolicitudes {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, { estado }: { estado?: string }) {
    const { unidadDeTrabajo, bandeja } = this.dependencias;
    const quien = await quienMira(operador, this.dependencias);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { filas, hayMasTerminadas } = await bandeja.listar(estado);
      return { solicitudes: filas.map((fila) => conAcciones(fila, quien)), hayMasTerminadas };
    });
  }
}

export class ObtenerSolicitud {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, { solicitudId }: { solicitudId: string }) {
    const { unidadDeTrabajo, bandeja } = this.dependencias;
    const quien = await quienMira(operador, this.dependencias);
    return unidadDeTrabajo.ejecutar(operador, async (): Promise<FilaConAcciones & { historial: Intento[] }> => {
      const fila = await bandeja.buscar(solicitudId);
      if (!fila) throw new RecursoNoEncontrado('La solicitud');
      return { ...conAcciones(fila, quien), historial: await bandeja.intentosDe(solicitudId) };
    });
  }
}
