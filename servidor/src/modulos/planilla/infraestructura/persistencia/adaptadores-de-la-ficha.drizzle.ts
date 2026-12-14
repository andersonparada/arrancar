import { eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { NIT_CONSUMIDOR_FINAL, terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDeTerceros,
  ConsultasDeUbicacion,
  TerceroParaTrabajador,
  UbicacionLeida,
} from '../../aplicacion/puertos/puertos-de-la-ficha.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';

/** Lee la persona de Terceros bajo la seguridad por cuenta: la de otra cuenta no existe para quien pregunta (S11). */
export class ConsultasDeTercerosDrizzle implements ConsultasDeTerceros {
  async obtener(terceroId: string): Promise<TerceroParaTrabajador> {
    const [fila] = await transaccionEnCurso().select().from(terceros).where(eq(terceros.id, terceroId));
    if (!fila) throw new RecursoNoEncontrado('La persona');
    return {
      id: fila.id,
      nombre: fila.nombreMostrar,
      nombres: fila.nombres,
      apellidos: fila.apellidos,
      esIndividual: fila.tipo === 'individual',
      activo: fila.activo,
      tieneDpi: fila.dpi !== null && fila.dpi !== '',
      tieneNit: fila.nit !== null && fila.nit !== '' && fila.nit !== NIT_CONSUMIDOR_FINAL,
    };
  }
}

/** Lee la localidad y el grupo bajo la seguridad por empresa y por alcance: lo que el usuario no ve no existe. */
export class ConsultasDeUbicacionDrizzle implements ConsultasDeUbicacion {
  async localidad(localidadId: string): Promise<UbicacionLeida | null> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: localidades.activo, departamentoCodigo: localidades.departamentoCodigo })
      .from(localidades)
      .where(eq(localidades.id, localidadId));
    return fila
      ? { activa: fila.activo, localidadId: null, departamentoCodigo: fila.departamentoCodigo, periodicidad: null }
      : null;
  }

  async grupo(grupoDePagoId: string): Promise<UbicacionLeida | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        activo: gruposDePago.activo,
        localidadId: gruposDePago.localidadId,
        periodicidad: gruposDePago.periodicidad,
      })
      .from(gruposDePago)
      .where(eq(gruposDePago.id, grupoDePagoId));
    return fila
      ? {
          activa: fila.activo,
          localidadId: fila.localidadId,
          departamentoCodigo: null,
          periodicidad: fila.periodicidad,
        }
      : null;
  }
}
