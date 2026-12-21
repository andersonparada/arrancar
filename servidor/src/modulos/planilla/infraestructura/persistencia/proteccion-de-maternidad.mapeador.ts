import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { ProteccionDeMaternidad } from '../../dominio/proteccion-de-maternidad.js';
import type { proteccionesDeMaternidad } from './protecciones-de-maternidad.tablas.js';

type Fila = typeof proteccionesDeMaternidad.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad. */
export const mapeadorDeProteccion = {
  aEntidad(fila: Fila): ProteccionDeMaternidad {
    const { juzgado, expediente, fechaDeAutorizacion } = fila;
    const autorizacion =
      juzgado !== null && expediente !== null && fechaDeAutorizacion !== null
        ? { juzgado, expediente, fechaDeAutorizacion }
        : null;
    return ProteccionDeMaternidad.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      trabajadorId: fila.trabajadorId,
      relacionId: fila.relacionId,
      localidadId: fila.localidadId,
      grupoDePagoId: fila.grupoDePagoId,
      fechaDeAviso: fila.fechaDeAviso,
      fechaDeCertificacion: fila.fechaDeCertificacion,
      fechaProbableDeParto: fila.fechaProbableDeParto,
      fechaRealDeParto: fila.fechaRealDeParto,
      fechaFinDeLactancia: fila.fechaFinDeLactancia,
      fechaFinDeProteccion: fila.fechaFinDeProteccion,
      autorizacion,
      anuladaEn: fila.anuladaEn?.toISOString() ?? null,
    });
  },

  /** La fila completa, para agregarla. */
  aFila(proteccion: ProteccionDeMaternidad): typeof proteccionesDeMaternidad.$inferInsert {
    const { id, empresaId, autorizacion, anuladaEn, ...datos } = proteccion.instantanea();
    return {
      ...datos,
      ...columnasDeLaAutorizacion(autorizacion),
      id: id.valor,
      empresaId: empresaId.valor,
      anuladaEn: anuladaEn ? new Date(anuladaEn) : null,
    };
  },

  /** Solo lo que la base deja reescribir (`RESTRICCIONES_DE_PLANILLA`): fechas, cierre, autorización y anulación. */
  aCambios(proteccion: ProteccionDeMaternidad) {
    const { autorizacion, anuladaEn, fechaFinDeProteccion, ...datos } = proteccion.instantanea();
    return {
      fechaDeAviso: datos.fechaDeAviso,
      fechaDeCertificacion: datos.fechaDeCertificacion,
      fechaProbableDeParto: datos.fechaProbableDeParto,
      fechaRealDeParto: datos.fechaRealDeParto,
      fechaFinDeLactancia: datos.fechaFinDeLactancia,
      fechaFinDeProteccion,
      ...columnasDeLaAutorizacion(autorizacion),
      anuladaEn: anuladaEn ? new Date(anuladaEn) : null,
    };
  },
};

function columnasDeLaAutorizacion(autorizacion: ReturnType<ProteccionDeMaternidad['instantanea']>['autorizacion']) {
  return {
    juzgado: autorizacion?.juzgado ?? null,
    expediente: autorizacion?.expediente ?? null,
    fechaDeAutorizacion: autorizacion?.fechaDeAutorizacion ?? null,
  };
}
