import { and, eq, isNull } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConstanciaDeEjercicio,
  ConstanciasDeCierre,
  DatosDeConstanciaDeCierre,
} from '../../aplicacion/puertos/puertos-de-ejercicios.js';
import { cierresDeEjercicio } from './cierres.tablas.js';

type Fila = typeof cierresDeEjercicio.$inferSelect;

const aConstancia = (fila: Fila): ConstanciaDeEjercicio => ({
  id: fila.id,
  ejercicio: fila.ejercicio,
  partidaDeCierreId: fila.partidaDeCierreId,
  partidaDeTrasladoId: fila.partidaDeTrasladoId,
  tipoDePersona: fila.tipoDePersona as ConstanciaDeEjercicio['tipoDePersona'],
  regimenIva: fila.regimenIva,
  regimenIsr: fila.regimenIsr,
  destino: fila.destino,
  resultadoCentavos: aCentavos(fila.resultado),
  resultadoDeAnterioresCentavos: aCentavos(fila.resultadoDeAnteriores),
  resultadoNetoDeLaAperturaCentavos: aCentavos(fila.resultadoNetoDeLaApertura),
  isrRegistradoCentavos: aCentavos(fila.isrRegistrado),
  retirosTrasladadosCentavos: aCentavos(fila.retirosTrasladados),
});

const aFila = (datos: DatosDeConstanciaDeCierre) => ({
  ejercicio: datos.ejercicio,
  partidaDeCierreId: datos.partidaDeCierreId,
  partidaDeTrasladoId: datos.partidaDeTrasladoId,
  tipoDePersona: datos.tipoDePersona,
  regimenIva: datos.regimenIva,
  regimenIsr: datos.regimenIsr,
  destino: datos.destino,
  resultado: deCentavos(datos.resultadoCentavos),
  resultadoDeAnteriores: deCentavos(datos.resultadoDeAnterioresCentavos),
  resultadoNetoDeLaApertura: deCentavos(datos.resultadoNetoDeLaAperturaCentavos),
  isrRegistrado: deCentavos(datos.isrRegistradoCentavos),
  retirosTrasladados: deCentavos(datos.retirosTrasladadosCentavos),
});

/** La tabla tiene seguridad por empresa (RLS); no se borra, se anula (lo cuidan los disparadores). */
export class ConstanciasDeCierreDrizzle implements ConstanciasDeCierre {
  async vigente(ejercicio: number): Promise<ConstanciaDeEjercicio | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(cierresDeEjercicio)
      .where(and(eq(cierresDeEjercicio.ejercicio, ejercicio), isNull(cierresDeEjercicio.anuladoEn)))
      .for('update');
    return fila ? aConstancia(fila) : null;
  }

  async agregar(datos: DatosDeConstanciaDeCierre): Promise<ConstanciaDeEjercicio> {
    const [fila] = await transaccionEnCurso()
      .insert(cierresDeEjercicio)
      .values({ empresaId: contextoEnCurso().empresaId, ...aFila(datos) })
      .returning();
    return aConstancia(fila!);
  }

  async anular(id: string, { usuarioId, motivo }: { usuarioId: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(cierresDeEjercicio)
      .set({ anuladoEn: new Date(), anuladoPor: usuarioId, motivoDeAnulacion: motivo })
      .where(eq(cierresDeEjercicio.id, id));
  }
}
