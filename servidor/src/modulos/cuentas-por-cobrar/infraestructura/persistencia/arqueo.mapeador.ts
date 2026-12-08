import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Arqueo, type OtroMedioDelArqueo } from '../../dominio/arqueo.js';
import type { ChequeContado } from '../../dominio/cheques-del-arqueo.js';
import type { LineaDeConteo } from '../../dominio/conteo-de-efectivo.js';
import type { arqueos } from './turnos.tablas.js';

type Fila = typeof arqueos.$inferSelect;

/** Traduce entre la fila de `arqueos` y la entidad; los desgloses se guardan en centavos enteros. */
export const mapeadorDeArqueo = {
  aEntidad(fila: Fila): Arqueo {
    return Arqueo.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      turnoId: fila.turnoId,
      cajaId: fila.cajaId,
      clase: fila.clase,
      arqueadoPor: fila.arqueadoPor,
      conteo: fila.conteo as LineaDeConteo[],
      efectivoContadoEnCentavos: aCentavos(fila.efectivoContado),
      efectivoEsperadoEnCentavos: aCentavos(fila.efectivoEsperado),
      cheques: fila.cheques as ChequeContado[],
      chequesContadosEnCentavos: aCentavos(fila.chequesContados),
      chequesEsperadosEnCentavos: aCentavos(fila.chequesEsperados),
      otrosMedios: fila.otrosMedios as OtroMedioDelArqueo[],
      motivoDeDiferencia: fila.motivoDeDiferencia,
      eraCiego: fila.eraCiego,
      estado: fila.estado,
    });
  },

  aFila(arqueo: Arqueo): typeof arqueos.$inferInsert {
    const propias = arqueo.instantanea();
    return {
      id: propias.id.valor,
      empresaId: propias.empresaId.valor,
      turnoId: propias.turnoId,
      cajaId: propias.cajaId,
      clase: propias.clase,
      arqueadoPor: propias.arqueadoPor,
      conteo: propias.conteo,
      efectivoContado: deCentavos(propias.efectivoContadoEnCentavos),
      efectivoEsperado: deCentavos(propias.efectivoEsperadoEnCentavos),
      diferencia: deCentavos(arqueo.diferenciaEnCentavos),
      otrosMedios: propias.otrosMedios,
      cheques: propias.cheques,
      chequesContados: deCentavos(propias.chequesContadosEnCentavos),
      chequesEsperados: deCentavos(propias.chequesEsperadosEnCentavos),
      diferenciaDeCheques: deCentavos(arqueo.diferenciaDeChequesEnCentavos),
      motivoDeDiferencia: propias.motivoDeDiferencia,
      eraCiego: propias.eraCiego,
    };
  },
};
