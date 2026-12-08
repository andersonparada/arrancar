import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { PropiedadesDeArqueo } from './arqueo.js';
import type { PartidaDelTurno } from './esperado-del-turno.js';

/** Lo que queda guardado al cerrar un turno: los totales tal como estaban, con el dinero como texto (§5.3). */
export interface FotoDeCierre {
  arqueoId: string;
  fondoInicial: string;
  efectivoEsperado: string;
  efectivoContado: string;
  diferencia: string;
  chequesEsperados: string;
  chequesContados: string;
  diferenciaDeCheques: string;
  motivoDeDiferencia: string | null;
  partidas: { origen: string; medioId: string; clase: string; monto: string }[];
}

/** La foto del turno al cerrar: lo del arqueo de cierre vigente más lo que entró y salió, por origen y medio. */
export function fotoDeCierreDe(
  arqueo: PropiedadesDeArqueo,
  contexto: { fondoInicialEnCentavos: number; partidas: readonly PartidaDelTurno[] },
): FotoDeCierre {
  const diferencia = arqueo.efectivoContadoEnCentavos - arqueo.efectivoEsperadoEnCentavos;
  const diferenciaDeCheques = arqueo.chequesContadosEnCentavos - arqueo.chequesEsperadosEnCentavos;
  return {
    arqueoId: arqueo.id.valor,
    fondoInicial: deCentavos(contexto.fondoInicialEnCentavos),
    efectivoEsperado: deCentavos(arqueo.efectivoEsperadoEnCentavos),
    efectivoContado: deCentavos(arqueo.efectivoContadoEnCentavos),
    diferencia: deCentavos(diferencia),
    chequesEsperados: deCentavos(arqueo.chequesEsperadosEnCentavos),
    chequesContados: deCentavos(arqueo.chequesContadosEnCentavos),
    diferenciaDeCheques: deCentavos(diferenciaDeCheques),
    motivoDeDiferencia: arqueo.motivoDeDiferencia,
    partidas: contexto.partidas.map(({ origen, medioId, clase, montoEnCentavos }) => ({
      origen,
      medioId,
      clase,
      monto: deCentavos(montoEnCentavos),
    })),
  };
}
