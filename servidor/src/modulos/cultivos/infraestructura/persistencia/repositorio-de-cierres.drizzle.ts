import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteDeRentaNuevo,
  CierreNuevo,
  CierreVigente,
  RepositorioDeCierres,
} from '../../aplicacion/puertos/cierres.js';
import { ajustesDeRentaAlCerrar } from './ajustes-de-renta-al-cerrar.tablas.js';
import { cierresDeCiclo } from './cierres-de-ciclo.tablas.js';
import { deterioroPorSalida } from './deterioro-por-salida.tablas.js';

const TAMANO_DE_TANDA = 1000;

export class RepositorioDeCierresDrizzle implements RepositorioDeCierres {
  async agregar(cierre: CierreNuevo): Promise<void> {
    const { totales, metodo } = cierre;
    await transaccionEnCurso()
      .insert(cierresDeCiclo)
      .values({
        ...{ id: cierre.id, empresaId: cierre.empresaId, cicloId: cierre.cicloId, localidadId: cierre.localidadId },
        fecha: cierre.fecha,
        costoReal: deCentavos(totales.costoRealCentavos),
        costoProvisional: deCentavos(totales.costoProvisionalCentavos),
        perdidas: deCentavos(totales.perdidasCentavos),
        diferencia: deCentavos(cierre.diferenciaCentavos),
        ajustado: deCentavos(cierre.ajustadoCentavos),
        deterioro: deCentavos(cierre.deterioroCentavos),
        absorbido: deCentavos(cierre.absorbidoCentavos),
        aResultados: deCentavos(cierre.aResultadosCentavos),
        documentoAdicionalId: cierre.documentoAdicionalId,
        documentoDeRebajaId: cierre.documentoDeRebajaId,
        preciosDeReferencia: cierre.preciosDeReferencia,
        ...{ coproductoAparte: metodo.coproductoAparte, subproductoAparte: metodo.subproductoAparte },
        ...{ sinProduccionEsperada: metodo.sinProduccionEsperada, origenDelMetodo: metodo.origen },
        desglose: cierre.desglose,
      });
    await this.agregarAjustes(cierre);
    await this.agregarDeterioros(cierre);
  }

  private async agregarDeterioros({ id, empresaId, localidadId, desglose }: CierreNuevo): Promise<void> {
    const filas = desglose.salidas
      .filter((salida) => salida.deterioroCentavos > 0)
      .map((salida) => ({
        ...{ empresaId, localidadId, cierreId: id },
        movimientoDeEntradaId: salida.movimientoDeEntradaId,
        movimientoDeSalidaId: salida.movimientoId,
        monto: deCentavos(salida.deterioroCentavos),
      }));
    for (let desde = 0; desde < filas.length; desde += TAMANO_DE_TANDA)
      await transaccionEnCurso()
        .insert(deterioroPorSalida)
        .values(filas.slice(desde, desde + TAMANO_DE_TANDA));
  }

  private async agregarAjustes(cierre: CierreNuevo): Promise<void> {
    if (cierre.ajustesDeRenta.length === 0) return;
    await transaccionEnCurso()
      .insert(ajustesDeRentaAlCerrar)
      .values(
        cierre.ajustesDeRenta.map((ajuste) => ({
          ...{ id: ajuste.id, empresaId: cierre.empresaId, cierreId: cierre.id, cicloId: cierre.cicloId },
          ...{ localidadId: cierre.localidadId, contratoId: ajuste.contratoId, articuloId: ajuste.articuloId },
          ...{ rubroId: ajuste.rubroId, cantidad: ajuste.cantidad, valorUnitario: ajuste.valorUnitario },
          ...{
            monto: deCentavos(ajuste.montoCentavos),
            cantidadPropuesta: ajuste.cantidadPropuesta,
            motivo: ajuste.motivo,
            porcentaje: ajuste.porcentaje,
          },
        })),
      );
  }

  async ajustesDe(cierreId: string): Promise<AjusteDeRentaNuevo[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(ajustesDeRentaAlCerrar)
      .where(eq(ajustesDeRentaAlCerrar.cierreId, cierreId));
    return filas.map((fila) => ({
      ...{ id: fila.id, contratoId: fila.contratoId, articuloId: fila.articuloId, rubroId: fila.rubroId },
      ...{ cantidad: fila.cantidad, cantidadPropuesta: fila.cantidadPropuesta, valorUnitario: fila.valorUnitario },
      montoCentavos: aCentavos(fila.monto),
      motivo: fila.motivo,
      porcentaje: fila.porcentaje,
    }));
  }

  async vigenteDe(cicloId: string): Promise<CierreVigente | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        id: cierresDeCiclo.id,
        fecha: cierresDeCiclo.fecha,
        documentoAdicionalId: cierresDeCiclo.documentoAdicionalId,
        documentoDeRebajaId: cierresDeCiclo.documentoDeRebajaId,
        desglose: cierresDeCiclo.desglose,
      })
      .from(cierresDeCiclo)
      .where(and(eq(cierresDeCiclo.cicloId, cicloId), eq(cierresDeCiclo.estado, 'vigente')))
      .for('update');
    return fila ?? null;
  }

  async marcarRevertido(entrada: { cierreId: string; fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(cierresDeCiclo)
      .set({
        estado: 'revertido',
        fechaDeAnulacion: entrada.fecha,
        motivoDeAnulacion: entrada.motivo,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(cierresDeCiclo.id, entrada.cierreId));
  }
}
