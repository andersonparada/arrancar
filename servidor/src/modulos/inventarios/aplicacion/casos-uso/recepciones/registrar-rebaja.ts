import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoDto, VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeRebaja } from '../../dto/por-recibir.dto.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { eventoDeCostoAjustado } from '../../kardex/eventos-de-recepciones.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import { avisosDeNotaSinMarca } from './aviso-de-nota.js';
import { avisosDeObra } from './aviso-de-obra.js';
import { avisosDeFacturaPorRecibir } from './aviso-de-rebaja.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';
import { PlanificadorDeRebaja, type RebajaPlaneada } from './planear-rebaja.js';

export class RegistrarRebajaDeCosto {
  private readonly registrador: RegistradorDeDocumento;
  private readonly planificador: PlanificadorDeRebaja;

  constructor(private readonly dependencias: DependenciasDeRecepciones) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.planificador = new PlanificadorDeRebaja(dependencias);
  }

  /**
   * Una nota de crédito sin devolución física baja el costo de las entradas de su factura (§6.3, §7.5), de los
   * renglones de saldo inicial que se elijan o de las entradas que recibieron su flete (INV-5e): el monto se reparte
   * entre ellas y el motor decide cuánto absorbe la existencia (baja el valor del
   * artículo) y cuánto va a resultados (lo que ya salió). No tiene bodega ni mueve existencias. Publica `costo_ajustado`.
   * @throws LineaNoRecibible, LineaDescartada si la nota no se puede aplicar; LineaSobrerrecibida si el monto pasa del costo
   *   de la línea que falta por aplicar.
   * @throws DocumentoInvalido si la factura no tiene entradas o la fecha es anterior a ellas.
   * @throws AplicacionDeLaNotaObligatoria, NotaAplicadaAntesDeEmitirse, RebajaMayorQueLoRepartido.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeRebaja, vista: VistaDelKardex): Promise<DocumentoDto> {
    const { unidadDeTrabajo, publicadorEventos, consultas } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const rebaja = await this.planificador.planear(solicitud);
      const { plan, articulos, lineasDeCompra } = rebaja;
      const avisos = await this.avisos(operador, rebaja);
      const registro = await this.registrador.registrar(operador, { plan, articulos });
      const { documento, movimientos } = registro;
      const desglose = await new EmisorDeCostos(this.dependencias).ajuste(operador, {
        documentoId: documento.id,
        fecha: documento.fecha,
        movimientos,
      });
      await publicadorEventos.publicar([
        eventoDeCostoAjustado(
          { empresaId: operador.empresaId, documento, movimientos, articulos, lineasDeCompra },
          desglose,
        ),
        ...registro.eventosDeRecalculo,
      ]);
      const deObras = await avisosDeObra(this.dependencias, operador, { registro: 'rebaja', desglose });
      return { ...(await consultas.documento(documento.id)), avisos: [...avisos, ...deObras] };
    });
    return documentoSegunLaVista(dto, vista);
  }

  /** El mismo aviso de la devolución, con la palabra de este documento, y el de lo que falta por recibir. */
  private async avisos(operador: Operador, { nota, sobre, lineaIds }: RebajaPlaneada): Promise<string[]> {
    if (sobre.tipo === 'saldos_iniciales') return [];
    const avisos = await avisosDeNotaSinMarca(this.dependencias, operador, { nota, lineaIds });
    const deLoQueFalta =
      sobre.tipo === 'recepciones' ? await avisosDeFacturaPorRecibir(this.dependencias, nota.documentoAfectadoId!) : [];
    return [...avisos.map((aviso) => aviso.replace('la devolución', 'la rebaja')), ...deLoQueFalta];
  }
}
