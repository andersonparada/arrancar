import type { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { LineaDePartida } from './linea-de-partida.js';
import { totalesDe } from './linea-de-partida.js';
import { periodoDeFecha } from './periodo.js';
import { datosDePartidaValidos, type ContextoDePartida, type DatosDePartida } from './reglas-de-partida.js';
import type { EstadoDePartida, TipoDePartida } from './tipos-de-partida.js';

export type PartidaId = Identificador<'Partida'>;

export interface PropiedadesDePartida {
  id: PartidaId;
  empresaId: Identificador<'Empresa'>;
  numero: number | null;
  anioDeNumero: number | null;
  tipo: TipoDePartida;
  estado: EstadoDePartida;
  fecha: string;
  fechaDelHecho: string | null;
  ejercicio: number;
  mes: number;
  glosa: string;
  /** Centavos: lo que suma el Debe (igual al Haber en una partida contabilizada). */
  total: number;
  esConciliatoria: boolean;
  hechoEventoId: string | null;
  origenModulo: string | null;
  origenDocumentoId: string | null;
  reversaDeId: PartidaId | null;
  /** La contraria o la reversa de algo que recogió la apertura: al rearmar se anula y se vuelve a hacer. */
  deLoRecogido: boolean;
  respaldoArchivoId: string | null;
  referenciaDeRespaldo: string | null;
  enviadaPor: string | null;
  aprobadaPor: string | null;
  aprobadaEn: Date | null;
  anuladaEn: Date | null;
  anuladaPor: string | null;
  motivoDeAnulacion: string | null;
  lineas: LineaDePartida[];
}

/** Quién aprueba y si puede aprobar la que él mismo envió. */
export interface Aprobador {
  usuarioId: string;
  puedeAprobarPropias: boolean;
}

/** El número que se le dio al contabilizar: el correlativo y el año que lo reinicia. */
export interface NumeroDePartida {
  numero: number;
  anio: number;
}

/** Lo que no tiene una partida recién escrita: número, hecho, origen, respaldo, aprobación ni anulación. */
export const camposDeNuevaPartida = () =>
  ({
    numero: null,
    anioDeNumero: null,
    estado: 'borrador',
    fechaDelHecho: null,
    hechoEventoId: null,
    origenModulo: null,
    origenDocumentoId: null,
    reversaDeId: null,
    deLoRecogido: false,
    respaldoArchivoId: null,
    referenciaDeRespaldo: null,
    enviadaPor: null,
    aprobadaPor: null,
    aprobadaEn: null,
    anuladaEn: null,
    anuladaPor: null,
    motivoDeAnulacion: null,
  }) as const;

/** Los campos que se escriben (y se pueden editar mientras es borrador), ya revisados. */
export function camposEditables(datos: DatosDePartida, contexto: ContextoDePartida) {
  const limpios = datosDePartidaValidos(datos, contexto);
  const periodo = periodoDeFecha(limpios.fecha, limpios.periodo13);
  return {
    tipo: limpios.tipo,
    fecha: limpios.fecha,
    ejercicio: periodo.ejercicio,
    mes: periodo.mes,
    glosa: limpios.glosa,
    total: totalesDe(limpios.lineas).debe,
    esConciliatoria: limpios.esConciliatoria,
    referenciaDeRespaldo: limpios.referenciaDeRespaldo,
    lineas: limpios.lineas,
  };
}
