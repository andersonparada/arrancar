import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioContratos } from '../../aplicacion/puertos/contratos.js';
import type { Contrato, ContratoId } from '../../dominio/contrato.js';
import type { ParcelaDelContrato } from '../../dominio/datos-de-contrato.js';
import { mapeadorDeContrato } from './contrato.mapeador.js';
import { contratos } from './contratos.tablas.js';
import { parcelasDeContratos } from './parcelas-de-contratos.tablas.js';

/** La tabla tiene seguridad por empresa y por localidad (RLS); el contrato y sus parcelas se escriben juntos. */
export class RepositorioContratosDrizzle implements RepositorioContratos {
  async buscarBloqueando(id: ContratoId): Promise<Contrato | null> {
    const [fila] = await transaccionEnCurso().select().from(contratos).where(eq(contratos.id, id.valor)).for('update');
    return fila ? mapeadorDeContrato.aEntidad(fila) : null;
  }

  async agregar(contrato: Contrato, parcelas: ParcelaDelContrato[]): Promise<void> {
    await transaccionEnCurso().insert(contratos).values(mapeadorDeContrato.aFila(contrato));
    await this.ligar(contrato, parcelas);
  }

  async guardar(contrato: Contrato): Promise<void> {
    await transaccionEnCurso()
      .update(contratos)
      .set(mapeadorDeContrato.aFila(contrato))
      .where(eq(contratos.id, contrato.id.valor));
  }

  async reemplazarParcelas(contrato: Contrato, parcelas: ParcelaDelContrato[]): Promise<void> {
    await transaccionEnCurso().delete(parcelasDeContratos).where(eq(parcelasDeContratos.contratoId, contrato.id.valor));
    await this.ligar(contrato, parcelas);
  }

  async eliminar(contrato: Contrato): Promise<void> {
    await transaccionEnCurso().delete(contratos).where(eq(contratos.id, contrato.id.valor));
  }

  private async ligar(contrato: Contrato, parcelas: ParcelaDelContrato[]): Promise<void> {
    if (parcelas.length === 0) return;
    const { empresaId, localidadId } = contrato.instantanea();
    await transaccionEnCurso()
      .insert(parcelasDeContratos)
      .values(
        parcelas.map(({ parcelaId, superficieM2 }) => ({
          contratoId: contrato.id.valor,
          parcelaId,
          empresaId: empresaId.valor,
          localidadId,
          superficieM2,
        })),
      );
  }
}
