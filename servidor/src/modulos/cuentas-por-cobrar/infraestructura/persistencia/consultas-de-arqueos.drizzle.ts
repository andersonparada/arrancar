import { and, desc, eq, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ArqueoDto, FiltroDeArqueos } from '../../aplicacion/dto/arqueo.dto.js';
import type { ConsultasDeArqueos, OpcionesDeLecturaDeArqueos } from '../../aplicacion/puertos/puertos-de-arqueos.js';
import type { OtroMedioDelArqueo } from '../../dominio/arqueo.js';
import type { ChequeContado } from '../../dominio/cheques-del-arqueo.js';
import type { LineaDeConteo } from '../../dominio/conteo-de-efectivo.js';
import { arqueos } from './turnos.tablas.js';

const LIMITE_DE_ARQUEOS = 200;

type Fila = typeof arqueos.$inferSelect;

/** Lo contado: se muestra siempre, porque lo cuenta quien lo está viendo. */
const contado = (fila: Fila) => ({
  conteo: (fila.conteo as LineaDeConteo[]).map(({ denominacionCentavos, cantidad }) => ({
    denominacion: deCentavos(denominacionCentavos),
    cantidad,
  })),
  efectivoContado: fila.efectivoContado,
  cheques: (fila.cheques as ChequeContado[]).map(({ numero, banco, montoCentavos }) => ({
    numero,
    banco,
    monto: deCentavos(montoCentavos),
  })),
  chequesContados: fila.chequesContados,
});

/** Lo esperado y las diferencias: con el arqueo ciego solo salen para quien puede verlos (S-18); se quitan aquí, en la API. */
const esperado = (fila: Fila, visible: boolean) => ({
  efectivoEsperado: visible ? fila.efectivoEsperado : null,
  diferencia: visible ? fila.diferencia : null,
  chequesEsperados: visible ? fila.chequesEsperados : null,
  diferenciaDeCheques: visible ? fila.diferenciaDeCheques : null,
  otrosMedios: (fila.otrosMedios as OtroMedioDelArqueo[]).map((medio) => ({
    medioId: medio.medioId,
    declarado: deCentavos(medio.declaradoEnCentavos),
    esperado: visible ? deCentavos(medio.esperadoEnCentavos) : null,
  })),
});

function aDto(fila: Fila, verEsperado: boolean): ArqueoDto {
  return {
    id: fila.id,
    turnoId: fila.turnoId,
    cajaId: fila.cajaId,
    clase: fila.clase,
    realizadoEn: fila.realizadoEn.toISOString(),
    arqueadoPor: fila.arqueadoPor,
    ...contado(fila),
    ...esperado(fila, verEsperado || !fila.eraCiego),
    motivoDeDiferencia: fila.motivoDeDiferencia,
    eraCiego: fila.eraCiego,
    estado: fila.estado,
    motivoDeAnulacion: fila.motivoDeAnulacion,
  };
}

/** La seguridad por alcance de las cajas limita los arqueos que se ven. El dinero viaja como texto. */
export class ConsultasDeArqueosDrizzle implements ConsultasDeArqueos {
  async listar(
    { turnoId, cajaId }: FiltroDeArqueos,
    { verEsperado }: OpcionesDeLecturaDeArqueos,
  ): Promise<ArqueoDto[]> {
    const condiciones: SQL[] = [];
    if (turnoId) condiciones.push(eq(arqueos.turnoId, turnoId));
    if (cajaId) condiciones.push(eq(arqueos.cajaId, cajaId));
    const filas = await transaccionEnCurso()
      .select()
      .from(arqueos)
      .where(and(...condiciones))
      .orderBy(desc(arqueos.realizadoEn))
      .limit(LIMITE_DE_ARQUEOS);
    return filas.map((fila) => aDto(fila, verEsperado));
  }

  async obtener(arqueoId: string, { verEsperado }: OpcionesDeLecturaDeArqueos): Promise<ArqueoDto> {
    const [fila] = await transaccionEnCurso().select().from(arqueos).where(eq(arqueos.id, arqueoId));
    if (!fila) throw new RecursoNoEncontrado('El arqueo');
    return aDto(fila, verEsperado);
  }
}
