import { and, eq, ne } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DeclaracionPorGuardar,
  PresentacionPorGuardar,
  RepositorioDeDeclaraciones,
} from '../../aplicacion/puertos/puertos-de-declaraciones.js';
import type { DeclaracionDeIgss } from '../../dominio/declaraciones/datos-de-declaracion.js';
import { totalDeCuotas } from '../../dominio/declaraciones/reglas-de-declaracion.js';
import { declaracionesDeIgss } from './declaraciones-de-igss.tablas.js';
import { declaracionDeIgss } from './declaraciones.mapeadores.js';

const textoONulo = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

/** Guarda y recupera las declaraciones del IGSS; la seguridad por empresa (RLS) la pone la base. */
export class RepositorioDeDeclaracionesDrizzle implements RepositorioDeDeclaraciones {
  async agregar({ mes, resumen, ...estimado }: DeclaracionPorGuardar): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(declaracionesDeIgss)
      .values({
        empresaId: deLaTransaccion.empresa(),
        mes,
        trabajadores: resumen.trabajadores,
        base: deCentavos(resumen.baseCentavos),
        laboral: deCentavos(resumen.laboralCentavos),
        patronal: deCentavos(resumen.patronalCentavos),
        irtra: deCentavos(resumen.irtraCentavos),
        intecap: deCentavos(resumen.intecapCentavos),
        total: deCentavos(totalDeCuotas(resumen)),
        ajusteEstimado: textoONulo(estimado.ajusteEstimadoCentavos),
        ajusteMaximo: textoONulo(estimado.ajusteMaximoCentavos),
      })
      .returning({ id: declaracionesDeIgss.id });
    return fila!.id;
  }

  async bloquear(id: string): Promise<DeclaracionDeIgss | null> {
    await transaccionEnCurso()
      .select({ id: declaracionesDeIgss.id })
      .from(declaracionesDeIgss)
      .where(eq(declaracionesDeIgss.id, id))
      .for('update');
    return this.buscar(id);
  }

  async buscar(id: string): Promise<DeclaracionDeIgss | null> {
    const [fila] = await transaccionEnCurso().select().from(declaracionesDeIgss).where(eq(declaracionesDeIgss.id, id));
    return fila ? declaracionDeIgss(fila) : null;
  }

  async delMes(mes: string): Promise<DeclaracionDeIgss | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(declaracionesDeIgss)
      .where(and(eq(declaracionesDeIgss.mes, mes), ne(declaracionesDeIgss.estado, 'anulada')));
    return fila ? declaracionDeIgss(fila) : null;
  }

  async presentar(id: string, presentacion: PresentacionPorGuardar): Promise<void> {
    await transaccionEnCurso()
      .update(declaracionesDeIgss)
      .set({
        estado: 'presentada',
        numeroDePlanillaIgss: presentacion.numeroDePlanillaIgss,
        fechaDePresentacion: presentacion.fecha,
        observaciones: presentacion.observaciones,
        totalDeLaBoleta: deCentavos(presentacion.boletaCentavos),
        recargos: deCentavos(presentacion.recargosCentavos),
        ajuste: deCentavos(presentacion.ajusteCentavos),
        ajusteDeProduccion: deCentavos(presentacion.ajusteDeProduccionCentavos),
        motivoDelAjuste: presentacion.motivoDelAjuste,
      })
      .where(eq(declaracionesDeIgss.id, id));
  }

  async pagar(id: string, pago: { movimientoId: string; fecha: string; recargosCentavos: number }): Promise<void> {
    await transaccionEnCurso()
      .update(declaracionesDeIgss)
      .set({
        estado: 'pagada',
        pagoMovimientoId: pago.movimientoId,
        fechaDePago: pago.fecha,
        recargosPagados: deCentavos(pago.recargosCentavos),
      })
      .where(eq(declaracionesDeIgss.id, id));
  }

  async anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(declaracionesDeIgss)
      .set({ estado: 'anulada', fechaDeAnulacion: anulacion.fecha, motivoDeAnulacion: anulacion.motivo })
      .where(eq(declaracionesDeIgss.id, id));
  }

  async delMovimiento(movimientoId: string): Promise<DeclaracionDeIgss[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(declaracionesDeIgss)
      .where(eq(declaracionesDeIgss.pagoMovimientoId, movimientoId));
    return filas.map(declaracionDeIgss);
  }
}
