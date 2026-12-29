import { count } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DatosDelEmisor, RepositorioDelEmisor } from '../../aplicacion/puertos/repositorio-del-emisor.js';
import { conexiones } from './conexiones.tablas.js';
import { datosDelEmisor } from './datos-del-emisor.tablas.js';

const columnas = { esDePractica: datosDelEmisor.esDePractica, correoDeCopia: datosDelEmisor.correoDeCopia };

export class RepositorioDelEmisorDrizzle implements RepositorioDelEmisor {
  async obtener(): Promise<DatosDelEmisor | null> {
    const [fila] = await transaccionEnCurso().select(columnas).from(datosDelEmisor);
    return fila ?? null;
  }

  async guardar(datos: DatosDelEmisor): Promise<void> {
    const tx = transaccionEnCurso();
    const cambiadas = await tx.update(datosDelEmisor).set(datos).returning({ id: datosDelEmisor.empresaId });
    if (cambiadas.length > 0) return;
    await tx.insert(datosDelEmisor).values({ ...datos, empresaId: deLaTransaccion.empresa() });
  }

  async contarConexiones(): Promise<number> {
    const [fila] = await transaccionEnCurso().select({ total: count() }).from(conexiones);
    return fila!.total;
  }
}
