import { eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { Anulacion, NuevaRecepcion, RepositorioDeRecepciones } from '../../aplicacion/puertos/recepciones.js';
import { lineasDeRecepciones, recepciones } from './recepciones.tablas.js';

/** Las tablas tienen seguridad por empresa y por la localidad de su orden (RLS). */
export class RepositorioDeRecepcionesDrizzle implements RepositorioDeRecepciones {
  async porClave(clave: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: recepciones.id, hashDelContenido: recepciones.hashDelContenido })
      .from(recepciones)
      .where(eq(recepciones.claveDeIdempotencia, clave));
    return fila ?? null;
  }

  async agregar({ lineas, ...recepcion }: NuevaRecepcion): Promise<void> {
    const empresaId = deLaTransaccion.empresa();
    await transaccionEnCurso()
      .insert(recepciones)
      .values({ ...recepcion, empresaId });
    await transaccionEnCurso()
      .insert(lineasDeRecepciones)
      .values(lineas.map((linea) => ({ ...linea, recepcionId: recepcion.id, empresaId })));
  }

  async anular(id: string, { usuarioId, en, motivo }: Anulacion): Promise<void> {
    await transaccionEnCurso()
      .update(recepciones)
      .set({ estado: 'anulada', anuladaPor: usuarioId, anuladaEn: en, motivoDeAnulacion: motivo })
      .where(eq(recepciones.id, id));
  }
}
