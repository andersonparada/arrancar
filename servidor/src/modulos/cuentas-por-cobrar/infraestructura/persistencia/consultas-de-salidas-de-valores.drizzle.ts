import { count, desc, eq, getTableColumns } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeSalidasDeValores, FilaDeSalida } from '../../aplicacion/puertos/puertos-de-salidas.js';
import { pagos } from '../../../planilla/infraestructura/persistencia/pagos.tablas.js';
import { conceptosDeCaja } from './catalogos-de-caja.tablas.js';
import { nombreDe } from './directos-del-rango.consulta.js';
import { aSalidaDeValores } from './salida-de-valores.mapeador.js';
import { salidasDeValores as tabla } from './salidas-de-valores.tablas.js';

const consulta = () =>
  transaccionEnCurso()
    .select({
      salida: getTableColumns(tabla),
      conceptoNombre: conceptosDeCaja.nombre,
      registradaPor: nombreDe(tabla.creadoPor),
      entregadoEl: pagos.fechaDeEntrega,
    })
    .from(tabla)
    .leftJoin(conceptosDeCaja, eq(conceptosDeCaja.id, tabla.conceptoId))
    .leftJoin(pagos, eq(pagos.id, tabla.pagoDePlanillaId));

function aFila({
  salida,
  conceptoNombre,
  registradaPor,
  entregadoEl,
}: Awaited<ReturnType<typeof consulta>>[number]): FilaDeSalida {
  const { fechaDeAnulacion, motivoDeAnulacion } = salida;
  const anulacion = fechaDeAnulacion === null ? null : { fecha: fechaDeAnulacion, motivo: motivoDeAnulacion! };
  return { salida: aSalidaDeValores(salida), conceptoNombre, registradaPor, anulacion, entregadoEl };
}

export class ConsultasDeSalidasDeValoresDrizzle implements ConsultasDeSalidasDeValores {
  async listar({ pagina, limite }: { pagina: number; limite: number }) {
    const filas = await consulta()
      .orderBy(desc(tabla.fecha), desc(tabla.anioDeNumero), desc(tabla.numero))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const [{ total } = { total: 0 }] = await transaccionEnCurso().select({ total: count() }).from(tabla);
    return { filas: filas.map(aFila), total };
  }

  async buscar(id: string): Promise<FilaDeSalida | null> {
    const [fila] = await consulta().where(eq(tabla.id, id));
    return fila ? aFila(fila) : null;
  }
}
