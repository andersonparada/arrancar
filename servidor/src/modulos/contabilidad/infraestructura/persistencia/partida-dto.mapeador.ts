import type { LineaDePartidaDto, PartidaDto, PartidaResumenDto } from '../../aplicacion/dto/partida.dto.js';
import type { lineasDePartida } from './lineas-de-partida.tablas.js';
import type { partidas } from './partidas.tablas.js';

type FilaDePartida = typeof partidas.$inferSelect;
type FilaDeLinea = typeof lineasDePartida.$inferSelect;

/** Una línea con el código y el nombre de su cuenta. */
export interface LineaLeida {
  linea: FilaDeLinea;
  cuentaCodigo: string;
  cuentaNombre: string;
  /** El nombre del tercero visible; nulo si no lleva o quien lee no puede verlo. */
  terceroNombre: string | null;
  /** Si quien lee puede ver el tercero de la línea (lectura reservada, P-14). */
  reservaLevantada: boolean;
}

const aTexto = (fecha: Date | null): string | null => fecha?.toISOString() ?? null;

export function aResumenDePartida(fila: FilaDePartida): PartidaResumenDto {
  return {
    id: fila.id,
    numero: fila.numero,
    anioDeNumero: fila.anioDeNumero,
    numeroDeDiario: fila.numeroDeDiario,
    tipo: fila.tipo,
    estado: fila.estado,
    fecha: fila.fecha,
    ejercicio: fila.ejercicio,
    mes: fila.mes,
    glosa: fila.glosa,
    total: fila.total,
    esConciliatoria: fila.esConciliatoria,
    origenModulo: fila.origenModulo,
    reversaDeId: fila.reversaDeId,
  };
}

function aLineaDto({ linea, reservaLevantada, ...nombres }: LineaLeida): LineaDePartidaDto {
  return {
    numero: linea.numero,
    cuentaId: linea.cuentaId,
    ...nombres,
    debe: linea.debe,
    haber: linea.haber,
    descripcion: linea.descripcion,
    terceroId: reservaLevantada ? linea.terceroId : null,
    referenciaReservada: linea.referenciaReservada,
    localidadId: linea.localidadId,
    departamentoId: linea.departamentoId,
  };
}

/** La ficha de la partida: el resumen, lo de su historia (envío, aprobación, anulación) y sus líneas. */
export function aDtoDePartida(datos: {
  fila: FilaDePartida;
  lineas: LineaLeida[];
  reversadaPorId: string | null;
}): PartidaDto {
  const { fila, lineas, reversadaPorId } = datos;
  return {
    ...aResumenDePartida(fila),
    fechaDelHecho: fila.fechaDelHecho,
    origenDocumentoId: fila.origenDocumentoId,
    reversadaPorId,
    referenciaDeRespaldo: fila.referenciaDeRespaldo,
    tieneArchivoDeRespaldo: fila.respaldoArchivoId !== null,
    enviadaPor: fila.enviadaPor,
    aprobadaPor: fila.aprobadaPor,
    aprobadaEn: aTexto(fila.aprobadaEn),
    anuladaEn: aTexto(fila.anuladaEn),
    anuladaPor: fila.anuladaPor,
    motivoDeAnulacion: fila.motivoDeAnulacion,
    lineas: lineas.map(aLineaDto),
  };
}
