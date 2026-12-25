import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeComprasYaContadas } from '../../aplicacion/puertos/compras-ya-contadas.js';
import { CompraYaContada, type CompraYaContadaId } from '../../dominio/compra-ya-contada.js';
import { comprasYaContadas } from './compras-ya-contadas.tablas.js';

type Fila = typeof comprasYaContadas.$inferSelect;

function aEntidad(fila: Fila): CompraYaContada {
  return CompraYaContada.reconstruir({
    id: Identificador.desde<'CompraYaContada'>(fila.id) as CompraYaContadaId,
    empresaId: Identificador.desde<'Empresa'>(fila.empresaId),
    localidadId: fila.localidadId,
    cicloId: fila.cicloId,
    lineaDeDocumentoId: fila.lineaDeDocumentoId,
    documentoDeCompraId: fila.documentoDeCompraId,
    conceptoDeGastoId: fila.conceptoDeGastoId,
    fechaDelOrigen: fila.fechaDelOrigen,
    montoCentavos: aCentavos(fila.monto),
    ivaNoAcreditableCentavos: aCentavos(fila.ivaNoAcreditable),
    estado: fila.estado,
    anulacion:
      fila.fechaDeAnulacion && fila.motivoDeAnulacion
        ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
        : null,
  });
}

/** La tabla tiene seguridad por empresa y localidad (RLS): ninguna consulta filtra por ellas. */
export class RepositorioDeComprasYaContadasDrizzle implements RepositorioDeComprasYaContadas {
  async buscarBloqueando(id: CompraYaContadaId): Promise<CompraYaContada | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(comprasYaContadas)
      .where(eq(comprasYaContadas.id, id.valor))
      .for('update');
    return fila ? aEntidad(fila) : null;
  }

  async agregar(marca: CompraYaContada): Promise<void> {
    const { id, empresaId, montoCentavos, ivaNoAcreditableCentavos, anulacion, ...datos } = marca.instantanea();
    await transaccionEnCurso()
      .insert(comprasYaContadas)
      .values({
        ...datos,
        id: id.valor,
        empresaId: empresaId.valor,
        monto: deCentavos(montoCentavos),
        ivaNoAcreditable: deCentavos(ivaNoAcreditableCentavos),
        fechaDeAnulacion: anulacion?.fecha ?? null,
      });
  }

  async guardarAnulacion(marca: CompraYaContada): Promise<void> {
    const { id, estado, anulacion } = marca.instantanea();
    await transaccionEnCurso()
      .update(comprasYaContadas)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(comprasYaContadas.id, id.valor));
  }

  async marcadoVigente(cicloId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<string>`coalesce(sum(${comprasYaContadas.monto}), 0)::text` })
      .from(comprasYaContadas)
      .where(and(eq(comprasYaContadas.cicloId, cicloId), eq(comprasYaContadas.estado, 'vigente')));
    return aCentavos(fila?.total ?? '0');
  }
}
