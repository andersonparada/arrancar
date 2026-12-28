import type { TipoDeParto } from './reglas-del-parto.js';

export const ESTADOS_REPRODUCTIVOS = ['vacia', 'servida', 'prenada', 'parida', 'seca'] as const;
export type EstadoReproductivo = (typeof ESTADOS_REPRODUCTIVOS)[number];

export type ResultadoDeDiagnostico = 'prenada' | 'vacia' | 'dudosa';

/** Lo último que se sabe de la hembra (solo lo vigente: un parto anulado no cuenta). */
export interface EventosParaElEstado {
  ultimoServicio: string | null;
  ultimoDiagnostico: { fecha: string; resultado: ResultadoDeDiagnostico } | null;
  /** `sinCrias`: una camada sin nacidos vivos (la cerda no queda criando). */
  ultimoParto: { fecha: string; tipo: TipoDeParto; sinCrias?: boolean } | null;
  /** El destete de la camada del último parto (cerdas): el de una camada anterior no dice nada de la de ahora. */
  ultimoDestete?: string | null;
  /** El día en que se secó la última lactancia cerrada por secado. */
  ultimoSecado: string | null;
}

interface Candidato {
  fecha: string;
  /** Si dos eventos caen el mismo día, gana el de mayor orden (el secado es lo último que ocurre en un día). */
  orden: number;
  estado: EstadoReproductivo;
}

const SERVICIO = 1;
const DIAGNOSTICO = 2;
const PARTO = 3;
const SECADO = 4;

function delDiagnostico({ fecha, resultado }: { fecha: string; resultado: ResultadoDeDiagnostico }): Candidato | null {
  if (resultado === 'dudosa') return null;
  return { fecha, orden: DIAGNOSTICO, estado: resultado === 'prenada' ? 'prenada' : 'vacia' };
}

function delParto({ fecha, tipo, sinCrias }: NonNullable<EventosParaElEstado['ultimoParto']>): Candidato {
  const perdio = sinCrias === true || tipo === 'aborto' || tipo === 'nacido_muerto';
  return { fecha, orden: PARTO, estado: perdio ? 'vacia' : 'parida' };
}

/** El destete solo vacía a la que seguía parida: no borra un servicio ni una preñez posteriores al parto. */
function conElDestete(estado: EstadoReproductivo, { ultimoParto, ultimoDestete }: EventosParaElEstado) {
  const destetada = estado === 'parida' && ultimoParto !== null && (ultimoDestete ?? '') >= ultimoParto.fecha;
  return destetada ? 'vacia' : estado;
}

function candidatosDe(eventos: EventosParaElEstado): Candidato[] {
  const { ultimoServicio, ultimoDiagnostico, ultimoParto, ultimoSecado } = eventos;
  const encontrados: (Candidato | null)[] = [
    ultimoServicio === null ? null : { fecha: ultimoServicio, orden: SERVICIO, estado: 'servida' },
    ultimoDiagnostico === null ? null : delDiagnostico(ultimoDiagnostico),
    ultimoParto === null ? null : delParto(ultimoParto),
    ultimoSecado === null ? null : { fecha: ultimoSecado, orden: SECADO, estado: 'seca' },
  ];
  return encontrados.filter((candidato): candidato is Candidato => candidato !== null);
}

/**
 * El estado reproductivo de una hembra: el del evento más reciente entre el último servicio (servida), diagnóstico
 * (preñada o vacía; uno dudoso no cambia nada), parto (parida; un aborto o un nacido muerto la dejan vacía) y secado
 * (seca). Sin ningún evento, está vacía. No se guarda: se deriva de los eventos (`diseno-ganaderia.md` §3.3).
 */
export function estadoReproductivo(eventos: EventosParaElEstado): EstadoReproductivo {
  const candidatos = candidatosDe(eventos);
  const ultimo = candidatos.reduce<Candidato | null>(
    (mejor, actual) =>
      mejor === null || actual.fecha > mejor.fecha || (actual.fecha === mejor.fecha && actual.orden > mejor.orden)
        ? actual
        : mejor,
    null,
  );
  return conElDestete(ultimo?.estado ?? 'vacia', eventos);
}
