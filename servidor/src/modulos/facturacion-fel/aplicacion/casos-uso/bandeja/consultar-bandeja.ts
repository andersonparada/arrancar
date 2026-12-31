import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { loQueSePuede, type LoQueSePuede, type QuienMira } from '../../../dominio/solicitud/bandeja.js';
import { PERMISO_DE_RESOLVER } from '../../../dominio/solicitud/resolver.js';
import type { DescriptorDeDocumentos } from '../../puertos/descriptor-de-documentos.js';
import type { QuienesResuelven } from '../../puertos/quienes-resuelven.js';
import type { FilaDeLaBandeja, RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import type { Intento } from '../../puertos/repositorio-del-envio.js';
import type { PoliticaDeEnvio } from '../../puertos/servicios-del-envio.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: RepositorioDeBandeja;
  resuelven: QuienesResuelven;
  politica: Pick<PoliticaDeEnvio, 'minutosAntesDeReenviar'>;
  documentos: DescriptorDeDocumentos;
}

/** El documento de la fila: con su nombre si quien mira lo ve; si no, solo que es de otra caja. */
export type DocumentoDeLaFila = { visible: true; id: string; referencia: string } | { visible: false };

export type FilaConAcciones = Omit<
  FilaDeLaBandeja,
  'solicitadaPorId' | 'enviadaEn' | 'conexionDetenida' | 'tieneConstancia' | 'anulada' | 'entregada'
> & {
  puede: LoQueSePuede;
  /** `null` si no es de un documento (una prueba) o su módulo está apagado. */
  documento: DocumentoDeLaFila | null;
};

async function quienMira(operador: Operador, { resuelven, politica }: Dependencias): Promise<QuienMira> {
  return {
    usuarioId: operador.usuarioId,
    esSuperacceso: operador.esSuperacceso,
    conPermisoDeResolver: await resuelven.conElPermiso(operador.empresaId, PERMISO_DE_RESOLVER),
    margenEnMinutos: await politica.minutosAntesDeReenviar(operador),
  };
}

type Descritos = Map<string, Map<string, string>>;

function documentoDe({ recursoDueno, documentoDuenoId }: FilaDeLaBandeja, descritos: Descritos) {
  const visibles = recursoDueno ? descritos.get(recursoDueno) : undefined;
  if (!visibles || !documentoDuenoId) return null;
  const referencia = visibles.get(documentoDuenoId);
  return referencia === undefined
    ? ({ visible: false } as const)
    : ({ visible: true, id: documentoDuenoId, referencia } as const);
}

function conAcciones(fila: FilaDeLaBandeja, quien: QuienMira, descritos: Descritos): FilaConAcciones {
  const {
    solicitadaPorId: _quien,
    enviadaEn: _enviada,
    conexionDetenida: _detenida,
    tieneConstancia: _constancia,
    anulada: _anulada,
    entregada: _entregada,
    ...visible
  } = fila;
  return { ...visible, puede: loQueSePuede(fila, quien), documento: documentoDe(fila, descritos) };
}

/** Corre dentro de la unidad de trabajo: cada módulo solo nombra lo que quien mira ve. */
async function describir(
  { documentos }: Dependencias,
  operador: Operador,
  filas: readonly FilaDeLaBandeja[],
): Promise<Descritos> {
  const porRecurso = new Map<string, string[]>();
  for (const { recursoDueno, documentoDuenoId } of filas) {
    if (!recursoDueno || !documentoDuenoId) continue;
    porRecurso.set(recursoDueno, [...(porRecurso.get(recursoDueno) ?? []), documentoDuenoId]);
  }
  const descritos: Descritos = new Map();
  for (const [recurso, ids] of porRecurso) {
    const visibles = await documentos.describir(operador, recurso, ids);
    if (visibles) descritos.set(recurso, new Map(visibles.map((d) => [d.documentoId, d.referencia])));
  }
  return descritos;
}

export class ListarSolicitudes {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, { estado }: { estado?: string }) {
    const { unidadDeTrabajo, bandeja } = this.dependencias;
    const quien = await quienMira(operador, this.dependencias);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { filas, hayMasTerminadas } = await bandeja.listar(estado);
      const descritos = await describir(this.dependencias, operador, filas);
      return { solicitudes: filas.map((fila) => conAcciones(fila, quien, descritos)), hayMasTerminadas };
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
      const descritos = await describir(this.dependencias, operador, [fila]);
      return { ...conAcciones(fila, quien, descritos), historial: await bandeja.intentosDe(solicitudId) };
    });
  }
}
