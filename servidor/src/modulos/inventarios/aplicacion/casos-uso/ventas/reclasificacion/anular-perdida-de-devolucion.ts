import { unoPorUno } from '../../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../../core/contratos/mediador.contratos.js';
import type { DocumentoGuardado } from '../../../puertos/repositorio-de-documentos.js';
import { RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from '../../ajustes/dependencias-de-ajustes.js';
import { sinCorrecciones } from '../../ajustes/guardia-de-correcciones.js';
import { AnularDocumento } from '../../movimientos/anular-documento.js';

type Orden = OrdenesEntreModulos['inventarios.anular_perdida_de_devolucion'];

/**
 * La orden `inventarios.anular_perdida_de_devolucion`. No pide la segregación de Ajustes: anular la devolución ya exige
 * la autorización de una segunda persona.
 */
export class AnularPerdidaDeDevolucion {
  private readonly anulador: AnularDocumento;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.anulador = new AnularDocumento(dependencias, 'ajuste', sinCorrecciones(dependencias.correcciones));
  }

  /** @throws MesCerrado, BodegaEnConteo, ExistenciaNegativa. */
  ejecutar(operador: Operador, { modulo, origenes, motivo }: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, publicadorEventos, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hallados = await unoPorUno(origenes, (documentoId) =>
        documentos.buscarPorOrigen({ clase: 'ajuste', modulo, documentoId }),
      );
      const vigentes = hallados.filter((documento): documento is DocumentoGuardado => documento !== null);
      const eventos = await unoPorUno(vigentes, (documento) => this.anular(operador, documento, motivo));
      await publicadorEventos.publicar(eventos.flat());
      return { anulados: vigentes.length };
    });
  }

  private async anular(operador: Operador, documento: DocumentoGuardado, motivo: string) {
    const { ajustes, consultasDeAjustes, auditoria } = this.dependencias;
    const ajusteId = documento.ajusteId!;
    const anterior = await consultasDeAjustes.obtener(ajusteId);
    const pedido = { documentoId: documento.id, motivo, moduloDelOrigen: 'cuentas-por-cobrar' };
    const eventos = await this.anulador.anularEnLaTransaccion(operador, pedido);
    await ajustes.anular(ajusteId, { usuarioId: operador.usuarioId, ahora: new Date(), motivo });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_AJUSTES, registroId: ajusteId, accion: 'anular' as const },
      ...{ anterior, motivo },
    });
    return eventos;
  }
}
