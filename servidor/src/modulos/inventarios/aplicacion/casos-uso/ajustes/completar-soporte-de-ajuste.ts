import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SoporteNoCompletable } from '../../errores-de-costo.js';
import { SoporteDeFaltanteCompletado } from '../../../dominio/eventos.js';
import type { MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import { ajusteSegunLaVista, type AjusteDto, type SolicitudDeSoporte } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { AjusteGuardado, LineaPorCompletar } from '../../puertos/repositorio-de-ajustes.js';
import { buscarBloqueando } from './aprobar-ajuste.js';
import { RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';

export interface SolicitudDeSoportePosterior extends SolicitudDeSoporte {
  /** Si falta, se usa el número que la línea ya tenga. */
  soporteNumero: string | null;
}

const AVISO_DE_EJERCICIO_ANTERIOR =
  'El faltante es de un año anterior: revise con su contador si rectifica la declaración de ese año.';

type ArchivoRevisado = Awaited<ReturnType<DependenciasDeAjustes['soportes']['revisar']>>;

interface Completable {
  ajuste: AjusteGuardado;
  linea: LineaPorCompletar;
  soporteNumero: string;
}

/**
 * Completa el soporte (número y archivo) de un faltante que se aprobó sin él (§CT-INV-b.9). No mueve el kardex, así que
 * se permite con el mes cerrado. Va en tres tiempos como `SubirSoporteDeAjuste`. Publica
 * `soporte_de_faltante_completado` con el costo que sigue faltando.
 */
export class CompletarSoporteDeAjuste {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  /**
   * @throws RecursoNoEncontrado si el ajuste o la línea no existen o no se ven.
   * @throws SoporteNoCompletable si no es un faltante sin soporte de un ajuste aprobado o falta el número.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si no se acepta el archivo.
   */
  async ejecutar(operador: Operador, pedido: SolicitudDeSoportePosterior, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, soportes } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, () => this.cargar(pedido, false));
    const revisado = await soportes.revisar(operador, pedido.contenido, pedido.nombre);
    return unidadDeTrabajo.ejecutar(operador, () => this.confirmar(operador, { pedido, revisado, vista }));
  }

  private async confirmar(
    operador: Operador,
    datos: { pedido: SolicitudDeSoportePosterior; revisado: ArchivoRevisado; vista: VistaDelKardex },
  ): Promise<AjusteDto> {
    const { ajustes, consultasDeAjustes, soportes, reloj, auditoria } = this.dependencias;
    const completable = await this.cargar(datos.pedido, true);
    const { ajuste, linea, soporteNumero } = completable;
    const antes = await consultasDeAjustes.obtener(ajuste.id);
    const archivo = await soportes.guardarRevisado(operador, datos.revisado, { recursoDueno: RECURSO_DE_AJUSTES });
    const hoy = await reloj.hoy(operador);
    await ajustes.completarSoporte(linea.id, { soporteNumero, soporteArchivoId: archivo.id, fecha: hoy });
    if (linea.soporteArchivoId) await soportes.eliminar(linea.soporteArchivoId, RECURSO_DE_AJUSTES);
    await auditoria.registrar({
      recurso: RECURSO_DE_AJUSTES,
      registroId: ajuste.id,
      accion: 'corregir',
      anterior: antes.lineas.find(({ id }) => id === linea.id),
    });
    const avisos = await this.publicar(operador, { completable, hoy });
    return { ...ajusteSegunLaVista(await consultasDeAjustes.obtener(ajuste.id), datos.vista), avisos };
  }

  private async cargar(pedido: SolicitudDeSoportePosterior, bloqueando: boolean): Promise<Completable> {
    const { ajustes } = this.dependencias;
    const ajuste = bloqueando
      ? await buscarBloqueando(this.dependencias, pedido.ajusteId)
      : await ajustes.buscar(pedido.ajusteId);
    if (!ajuste) throw new RecursoNoEncontrado('El ajuste');
    const linea = await ajustes.lineaPorCompletar(ajuste.id, pedido.lineaId);
    if (!linea) throw new RecursoNoEncontrado('La línea del ajuste');
    const soporteNumero = pedido.soporteNumero ?? linea.soporteNumero;
    // Solo un faltante congela `con_soporte`; en lo demás queda nulo.
    if (ajuste.estado !== 'aprobado' || linea.conSoporte !== false || !soporteNumero) throw new SoporteNoCompletable();
    return { ajuste, linea, soporteNumero };
  }

  /**
   * Sin costo por reclasificar (todo lo corrigieron errores de registro) no hay nada que contar.
   * @returns lo que quien completa el soporte debe saber.
   */
  private async publicar(
    operador: Operador,
    { completable, hoy }: { completable: Completable; hoy: string },
  ): Promise<string[]> {
    const { almacen, ajustes, publicadorEventos } = this.dependencias;
    const { ajuste, linea } = completable;
    const documentoId = (await ajustes.documentoDelAjuste(ajuste.id))!;
    const delDocumento = await almacen.movimientosDelDocumento(documentoId);
    const movimiento = delDocumento.find(({ id }) => id === linea.movimientoId)!;
    const costoCentavos = Number(await this.costoPorCompletar(movimiento));
    if (costoCentavos === 0) return [];
    await publicadorEventos.publicar([
      new SoporteDeFaltanteCompletado({
        empresaId: operador.empresaId,
        ajusteId: ajuste.id,
        documentoId,
        movimientoId: movimiento.id,
        tipoDeInventario: movimiento.tipoDeInventario!,
        fecha: hoy,
        fechaDelFaltante: movimiento.fecha,
        costoCentavos,
      }),
    ]);
    return movimiento.fecha.slice(0, 4) < hoy.slice(0, 4) ? [AVISO_DE_EJERCICIO_ANTERIOR] : [];
  }

  /** El costo actual del faltante menos lo que los errores de registro vigentes devolvieron. */
  private async costoPorCompletar(faltante: MovimientoDelKardex): Promise<bigint> {
    const vigentes = await this.dependencias.almacen.movimientosVigentes(faltante.articuloId);
    const corregido = vigentes
      .filter((m) => m.movimientoDeOrigenId === faltante.id && m.tipo === 'entrada')
      .reduce((suma, m) => suma + m.costoTotal, 0n);
    const costo = faltante.costoTotal < 0n ? -faltante.costoTotal : faltante.costoTotal;
    return costo - corregido;
  }
}
