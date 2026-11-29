import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { consolidarLineas, type LineaSinNumerar } from './partida-automatica.js';
import { Partida } from './partida.js';
import { totalesDe } from './linea-de-partida.js';
import { periodoDeFecha } from './periodo.js';
import { camposDeNuevaPartida } from './propiedades-de-partida.js';

export interface DatosDePartidaDeApertura {
  empresaId: string;
  /** La fecha de inicio contable: la apertura cae justo en ella. */
  fecha: string;
  /** La clave del módulo cuyos saldos arma: `origen_modulo` de la partida. */
  modulo: string;
  glosa: string;
  lineas: readonly LineaSinNumerar[];
}

/**
 * La partida de apertura de un módulo: tipo `apertura`, con la fecha de inicio, el módulo como origen y la empresa
 * como «documento» de origen (la base pide los dos juntos). Nace en borrador; el caso de uso la contabiliza.
 */
export function partidaDeApertura(datos: DatosDePartidaDeApertura): Partida {
  const lineas = consolidarLineas(datos.lineas);
  const periodo = periodoDeFecha(datos.fecha, false);
  return Partida.reconstruir({
    ...camposDeNuevaPartida(),
    id: Identificador.nuevo(),
    empresaId: Identificador.desde(datos.empresaId),
    tipo: 'apertura',
    fecha: datos.fecha,
    ejercicio: periodo.ejercicio,
    mes: periodo.mes,
    glosa: datos.glosa,
    total: totalesDe(lineas).debe,
    esConciliatoria: false,
    origenModulo: datos.modulo,
    origenDocumentoId: datos.empresaId,
    lineas,
  });
}
