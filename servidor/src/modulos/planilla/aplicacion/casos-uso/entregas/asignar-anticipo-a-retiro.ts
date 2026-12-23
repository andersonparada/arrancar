import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { CustodioSinAlcance } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirSaldoParaRepartir } from '../../../dominio/pagos/reglas-de-retiro.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { AnticipoAsignadoARetiro, AnticipoYaNoEstaPorPagar } from '../descuentos/errores-de-anticipos.js';
import { dejarRastroDeRegistroYPago } from '../descuentos/separacion-del-anticipo.js';
import { exigirMontosParaPagar } from '../pagos/dependencias-de-pagos.js';
import {
  fijarDesglose,
  registroYPaga,
  retiroYAnticipoParaModificar,
  type AnticipoDelRetiro,
  type DependenciasDeEntregas,
} from './dependencias-de-entregas.js';

/**
 * Asigna un anticipo «por pagar» a un retiro abierto: aparta su monto del retiro y queda por entregar. El anticipo sigue
 * «por pagar» hasta que el custodio lo entrega con su constancia (§37.20).
 */
export class AsignarAnticipoARetiro {
  constructor(private readonly dependencias: DependenciasDeEntregas) {}

  /**
   * @throws MontosSinPermiso, RetiroNoAbierto, AnticipoYaNoEstaPorPagar, AnticipoAsignadoARetiro, RetiroSinSaldo,
   *   CustodioSinAlcance, QuienRegistroNoPagaElAnticipo y CustodioRegistroElAnticipo.
   */
  ejecutar(
    operador: Operador,
    datos: AnticipoDelRetiro & { vista: VistaDeMontos },
  ): Promise<{ advertencias: AvisoDePago[] }> {
    exigirMontosParaPagar(datos.vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { retiro, antes, montoCentavos } = await retiroYAnticipoParaModificar(this.dependencias, datos);
      await this.exigirAsignable(retiro, { antes, montoCentavos });
      const conflicto = await registroYPaga(this.dependencias, { operador, antes, retiro, accion: 'asignar' });
      await this.asignar(operador, { retiro, antes, montoCentavos });
      await fijarDesglose(this.dependencias, operador, retiro);
      const { auditoria } = this.dependencias;
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: antes.id,
        accion: 'asignar',
        anterior: { ...antes, retiroId: retiro.id },
      });
      if (!conflicto) return { advertencias: [] };
      return { advertencias: [await dejarRastroDeRegistroYPago(auditoria, { operador, creado: antes })] };
    });
  }

  private async exigirAsignable(
    retiro: RetiroDePlanilla,
    { antes, montoCentavos }: { antes: DescuentoDto; montoCentavos: number },
  ): Promise<void> {
    const { entregas, consultas, custodios } = this.dependencias;
    if (antes.estado !== 'por_pagar') throw new AnticipoYaNoEstaPorPagar();
    if (await entregas.vigenteDe(antes.id)) throw new AnticipoAsignadoARetiro();
    const repartidoCentavos = await consultas.repartidoDelRetiro(retiro.id);
    exigirSaldoParaRepartir(retiro, { repartidoCentavos, nuevoCentavos: montoCentavos });
    const puede =
      retiro.custodioUsuarioId !== null && (await custodios.puedeEntregar(retiro.custodioUsuarioId, [], [antes.id]));
    if (!puede) throw new CustodioSinAlcance();
  }

  private async asignar(
    operador: Operador,
    datos: { retiro: RetiroDePlanilla; antes: DescuentoDto; montoCentavos: number },
  ): Promise<void> {
    const { retiro, antes, montoCentavos } = datos;
    const { localidadId, grupoDePagoId } = antes;
    await this.dependencias.entregas.agregar(
      {
        id: Identificador.nuevo().valor,
        descuentoId: antes.id,
        forma: 'efectivo_de_retiro',
        retiroId: retiro.id,
        montoCentavos,
        entregadoEn: null,
        entregadoPor: null,
        constancia: null,
        vigente: true,
        asignadaPor: operador.usuarioId,
      },
      { empresaId: operador.empresaId, localidadId, grupoDePagoId },
    );
  }
}
