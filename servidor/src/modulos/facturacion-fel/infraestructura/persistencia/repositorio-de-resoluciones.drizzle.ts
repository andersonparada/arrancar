import { desc, eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  RepositorioDeResoluciones,
  ResolucionRegistrada,
} from '../../aplicacion/puertos/repositorio-de-resoluciones.js';
import type { ClaseDeResolucion, ResolucionFiscal } from '../../dominio/resolucion-fiscal.js';
import { resolucionesFiscales as tabla } from './datos-del-emisor.tablas.js';

const columnas = {
  id: tabla.id,
  clase: tabla.clase,
  numero: tabla.numero,
  fecha: tabla.fecha,
  vigenteDesde: tabla.vigenteDesde,
  vigenteHasta: tabla.vigenteHasta,
};

const aResolucion = <F extends { clase: string }>(fila: F) => ({ ...fila, clase: fila.clase as ClaseDeResolucion });

export class RepositorioDeResolucionesDrizzle implements RepositorioDeResoluciones {
  async listar(): Promise<ResolucionRegistrada[]> {
    const filas = await transaccionEnCurso().select(columnas).from(tabla).orderBy(desc(tabla.vigenteDesde));
    return filas.map(aResolucion);
  }

  async buscar(id: string): Promise<ResolucionRegistrada | null> {
    const [fila] = await transaccionEnCurso().select(columnas).from(tabla).where(eq(tabla.id, id)).for('update');
    return fila ? aResolucion(fila) : null;
  }

  async agregar(resolucion: ResolucionFiscal): Promise<ResolucionRegistrada> {
    const [fila] = await transaccionEnCurso()
      .insert(tabla)
      .values({ ...resolucion, empresaId: deLaTransaccion.empresa() })
      .returning(columnas);
    return aResolucion(fila!);
  }

  async cerrar(id: string, vigenteHasta: string): Promise<void> {
    await transaccionEnCurso().update(tabla).set({ vigenteHasta }).where(eq(tabla.id, id));
  }
}
