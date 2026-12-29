import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import { unoPorUno } from '../../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../../core/contratos/mediador.contratos.js';
import type { DocumentoGuardado } from '../../../puertos/repositorio-de-documentos.js';
import { AjustePorVentaAnulada } from './ajuste-por-venta-anulada.js';
import type { DatosDeReclasificacion, DependenciasDeReclasificacion, SalidaPorAjustar } from './dependencias.js';
import { exigirPermisos } from './exigir-permisos.js';
import { comoDocumentoDeReemplazo } from './reclasificados.js';

type Orden = OrdenesEntreModulos['inventarios.registrar_perdida_de_devolucion'];

interface Devuelto {
  origenId: string;
  documento: DocumentoGuardado;
  renglones: SalidaPorAjustar['renglones'];
}

/** Lo devuelto de cada bodega va en un solo ajuste, con el origen de su primer renglón. */
function porBodega(devueltos: readonly Devuelto[]): SalidaPorAjustar[] {
  const bodegas = new Map<string, SalidaPorAjustar>();
  for (const { origenId, documento, renglones } of devueltos) {
    const bodega = bodegas.get(documento.bodegaId!) ?? { origenId, documento, renglones: [] };
    bodegas.set(documento.bodegaId!, { ...bodega, renglones: [...bodega.renglones, ...renglones] });
  }
  return [...bodegas.values()];
}

/** La orden `inventarios.registrar_perdida_de_devolucion`: lo que volvió y se perdió sale como faltante. */
export class RegistrarPerdidaDeDevolucion {
  private readonly ajuste: AjustePorVentaAnulada;

  constructor(private readonly dependencias: DependenciasDeReclasificacion) {
    this.ajuste = new AjustePorVentaAnulada(dependencias);
  }

  /** @throws FaltaPermisoParaReclasificar, RecursoNoEncontrado, MesCerrado, BodegaEnConteo. */
  ejecutar(operador: Operador, pedido: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, publicadorEventos, almacen } = this.dependencias;
    const { renglones, referencia, motivo, ...datos } = pedido;
    const reclasificacion: DatosDeReclasificacion = {
      ...{ ...datos, referencia, motivo, origenes: [] },
      observaciones: `${referencia}: se perdió lo devuelto. ${motivo}`,
    };
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Antes de los candados del kardex: la consulta de permisos usa otra conexión.
      await exigirPermisos(this.dependencias, operador, reclasificacion);
      const salidas = porBodega(await this.leer(renglones));
      await almacen.bloquear(salidas.flatMap((salida) => salida.renglones.map((renglon) => renglon.articuloId)));
      const { eventos, ...respuesta } = await this.sacar(operador, reclasificacion, salidas);
      await publicadorEventos.publicar(eventos);
      return respuesta;
    });
  }

  private leer(renglones: Orden['datos']['renglones']): Promise<Devuelto[]> {
    const { documentos, almacen } = this.dependencias;
    return unoPorUno(renglones, async ({ origenId, documentoId }) => {
      const documento = await documentos.buscar(documentoId);
      if (!documento) throw new RecursoNoEncontrado('La devolución de la venta');
      const movimientos = await almacen.movimientosDelDocumento(documentoId);
      const devueltos = movimientos.map((m) => ({
        ...{ articuloId: m.articuloId, loteId: m.loteId },
        porDevolver: m.cantidad < 0n ? -m.cantidad : m.cantidad,
      }));
      return { origenId, documento, renglones: devueltos };
    });
  }

  private async sacar(operador: Operador, datos: DatosDeReclasificacion, salidas: SalidaPorAjustar[]) {
    const hecho = datos.hecho as Orden['datos']['hecho'];
    const origenes = salidas.map((salida) => salida.origenId);
    const numeros = await this.ajuste.reservar(operador, { ...datos, origenes }, hecho);
    const hechos = await unoPorUno(salidas, async (salida, indice) => {
      const pedido = { datos, salida, numero: numeros[indice]! };
      return { salida, ...(await this.ajuste.registrar(operador, pedido, hecho)) };
    });
    return {
      documentos: hechos.map(({ salida, reemplazo }) =>
        comoDocumentoDeReemplazo(salida.origenId, reemplazo.documento, reemplazo.ajuste),
      ),
      requiereFactura: hechos.some(({ reemplazo }) => reemplazo.documento.requiereFactura),
      avisos: [...new Set(hechos.flatMap(({ reemplazo }) => reemplazo.avisos))],
      eventos: hechos.flatMap(({ eventos }) => eventos),
    };
  }
}
