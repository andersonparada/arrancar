import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { avisosVisibles, exigirConfirmaciones, exigirPedida, marcasDeAprobacion } from '../../../dominio/correccion.js';
import { FaltaLaBoleta } from '../../../dominio/errores-de-correccion.js';
import { PesoCorregido } from '../../../dominio/eventos.js';
import {
  correccionSegunLaVista,
  type CorreccionDto,
  type PedidoDeAprobacion,
  type VistaDeCorrecciones,
} from '../../dto/correccion.dto.js';
import { CambioLoRevisado, CorreccionNoEncontrada, HaceFaltaVerTodasLasBodegas } from '../../errores.js';
import type { CorreccionGuardada } from '../../puertos/repositorio-de-correcciones.js';
import { aplicarEnInventarios, datosDelEvento, renglonesAplicados, type Aplicada } from './aplicar-correccion.js';
import { RECURSO_DE_CORRECCIONES, type DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';
import { pedidasDe, RevisorDeCorrecciones, type Revision } from './revisar-correccion.js';

/** Aprueba una corrección: otra persona (o el dueño, o quien la empresa deje) y todo revisado otra vez. */
export class AprobarCorreccion {
  private readonly revisor: RevisorDeCorrecciones;

  constructor(private readonly dependencias: DependenciasDeCorrecciones) {
    this.revisor = new RevisorDeCorrecciones(dependencias);
  }

  /**
   * @throws HaceFaltaVerTodasLasBodegas, CorreccionNoPendiente, CambioLoRevisado, FaltaConfirmarAviso, FaltaLaBoleta,
   * LoPropioSoloElDueno, ArticuloYaContado y lo de Inventarios (existencias, meses, obras).
   */
  ejecutar(operador: Operador, pedido: PedidoDeAprobacion, vista: VistaDeCorrecciones): Promise<CorreccionDto> {
    if (!vista.veTodasLasBodegas) throw new HaceFaltaVerTodasLasBodegas();
    const { unidadDeTrabajo, correcciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { correccion, lote } = await this.bloquear(operador, pedido.correccionId);
      const revision = await this.revisor.revisar(operador, {
        ...{ lote, pedidas: pedidasDe(correccion), boletaArchivoId: correccion.boletaArchivoId, bloquear: true },
      });
      if (revision.huella !== pedido.huella) throw new CambioLoRevisado();
      const marcas = await this.exigirQuePueda(operador, { correccion, revision, pedido });
      await this.aplicar(operador, { correccion, lote, revision, pedido, marcas });
      return correccionSegunLaVista((await correcciones.buscar(correccion.id))!, vista);
    });
  }

  /** Primero la fila del lote, luego la corrección y los artículos: el mismo orden que al anular el lote. */
  private async bloquear(operador: Operador, correccionId: string) {
    const { correcciones, inventario } = this.dependencias;
    const vista = await correcciones.buscar(correccionId);
    if (!vista) throw new CorreccionNoEncontrada();
    const lote = await correcciones.lote(vista.ordenId, { bloquear: true });
    const correccion = await correcciones.buscar(correccionId, { bloquear: true });
    if (!lote || !correccion) throw new CorreccionNoEncontrada();
    exigirPedida(correccion.estado);
    const articuloIds = lote.productos.map((p) => p.articuloId);
    await inventario.tomarCandados(operador, { articuloIds, ajusteIds: [] });
    return { correccion, lote: (await correcciones.lote(vista.ordenId))! };
  }

  private async exigirQuePueda(
    operador: Operador,
    {
      correccion,
      revision,
      pedido,
    }: { correccion: CorreccionGuardada; revision: Revision; pedido: PedidoDeAprobacion },
  ) {
    const { politica } = this.dependencias;
    exigirConfirmaciones(revision.avisos, pedido.confirmaciones);
    const boletaEraObligatoria = await politica.boletaObligatoria(operador);
    if (boletaEraObligatoria && !correccion.boletaArchivoId) throw new FaltaLaBoleta();
    const esPropia = [correccion.creadoPor, correccion.loteAnotadoPor].includes(operador.usuarioId);
    const marcas = marcasDeAprobacion({
      ...{ esPropia, motivo: pedido.motivo },
      esElDueno: esPropia && (await politica.esElDueno(operador)),
      laEmpresaDejaLoPropio: esPropia && (await politica.laEmpresaDejaAprobarLoPropio(operador)),
    });
    return { ...marcas, boletaEraObligatoria };
  }

  private async aplicar(operador: Operador, aprobada: Aplicada) {
    const { correcciones, auditoria, publicadorDeEventos, diferencias } = this.dependencias;
    const { correccion, revision, pedido, marcas } = aprobada;
    const respuesta = await aplicarEnInventarios(this.dependencias.deCorrecciones, operador, aprobada);
    await correcciones.aprobar(correccion.id, {
      ...{ fecha: revision.fecha, documentoId: respuesta.documentoId, usuarioId: operador.usuarioId },
      ...{ motivo: pedido.motivo, ...marcas, avisos: revision.avisos, confirmaciones: pedido.confirmaciones },
      renglones: renglonesAplicados(revision.lineas, respuesta.movimientos, deCentavos),
    });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_CORRECCIONES, registroId: correccion.id, accion: 'autorizar' as const },
      // Sin los avisos de conteos y ajustes: la auditoría no se filtra por bodega. Quedan en la corrección.
      anterior: { ...correccion, avisos: avisosVisibles(revision.avisos, false), ...marcas },
    });
    await publicadorDeEventos.publicar([new PesoCorregido(datosDelEvento(operador, aprobada, respuesta))]);
    // Lo que cambió el costo de lo que ya consumió otro lote queda por poner al día.
    await diferencias.ejecutar(operador, {
      ...{ movimientos: [], documentos: [respuesta.documentoId], eventoId: randomUUID() },
    });
  }
}
