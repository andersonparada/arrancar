import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CAUSA_DE_MERMA } from '../../../dominio/ajuste.js';
import { revisarFechaDeSoporte } from '../../../dominio/soporte-de-faltante.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import type { AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeCompletarSoporte } from '../../dto/soporte-y-factura.dto.js';
import { LineaSinMovimiento } from '../../errores-de-soporte-y-factura.js';
import { SoporteNoCompletable } from '../../errores-de-costo.js';
import type { HuellaDeArchivo, LineaConFactura } from '../../puertos/soporte-y-factura.js';
import { RECURSO_DE_AJUSTES } from '../ajustes/dependencias-de-ajustes.js';
import { auditarLineas, lineaDe, respuestaDelAjuste, tomarAjuste, type AjusteTomado } from './apoyo.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';
import { esDeUnAnioAnterior, eventosDeSoporte } from './eventos-de-soporte.js';

const AVISO_DE_EJERCICIO_ANTERIOR =
  'El faltante es de un año anterior: revise con su contador si rectifica la declaración de ese año.';

interface Completable extends AjusteTomado {
  linea: LineaConFactura;
  soporte: { soporteNumero: string; soporteFecha: string | null };
}

/** Lo que liga el archivo de la línea: uno recién revisado, uno ya subido o el que ya tiene. */
type NuevoArchivo = (linea: LineaConFactura) => Promise<string | null>;

/**
 * Completa el soporte (número y archivo) de un faltante que se aprobó sin él (§CT-INV-b.9 e INV-SF G.1). No mueve el
 * kardex, así que se permite con el mes cerrado. El archivo que la línea tuviera se conserva y queda desligado.
 * Publica `soporte_de_faltante_completado` con el costo que sigue faltando.
 */
export class CompletarSoporteDeAjuste {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /**
   * @throws RecursoNoEncontrado si el ajuste o la línea no existen o no se ven.
   * @throws SoporteNoCompletable, LineaSinMovimiento, SoporteNoValido, FechaDeSoporteNoValida.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si no se acepta el archivo.
   */
  async ejecutar(operador: Operador, pedido: SolicitudDeCompletarSoporte, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo } = this.dependencias;
    const archivo = await this.prepararArchivo(operador, pedido);
    return unidadDeTrabajo.ejecutar(operador, () => this.confirmar(operador, { pedido, archivo, vista }));
  }

  /** El archivo que llega con la solicitud se revisa fuera de toda transacción, tras comprobar que hace falta. */
  private async prepararArchivo(operador: Operador, pedido: SolicitudDeCompletarSoporte): Promise<NuevoArchivo> {
    const { unidadDeTrabajo, soportes, archivos } = this.dependencias;
    const { archivo, soporteArchivoId } = pedido;
    if (!archivo) {
      return async (linea) => {
        if (!soporteArchivoId || soporteArchivoId === linea.soporteArchivoId) return linea.soporteArchivoId;
        await archivos.reclamar(soporteArchivoId, operador.usuarioId);
        return soporteArchivoId;
      };
    }
    await unidadDeTrabajo.ejecutar(operador, () => this.cargar(operador, pedido));
    const revisado = await soportes.revisar(operador, archivo.contenido, archivo.nombre);
    return async () => (await soportes.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_AJUSTES })).id;
  }

  private async cargar(operador: Operador, pedido: SolicitudDeCompletarSoporte): Promise<Completable> {
    const tomado = await tomarAjuste(this.dependencias, pedido.ajusteId);
    const linea = lineaDe(tomado.lineas, pedido.lineaId);
    // Solo un faltante congela `con_soporte`; en lo demás queda nulo.
    if (tomado.ajuste.estado !== 'aprobado' || linea.conSoporte !== false) throw new SoporteNoCompletable();
    if (!linea.movimientoId) throw new LineaSinMovimiento();
    const numero = textoOpcional(pedido.soporteNumero, 'Número del soporte', 60) ?? linea.soporteNumero;
    const fecha = pedido.soporteFecha ?? linea.soporteFecha;
    if (!numero) throw new SoporteNoCompletable();
    revisarFechaDeSoporte({ numero, fecha }, await this.dependencias.reloj.hoy(operador));
    return { ...tomado, linea, soporte: { soporteNumero: numero, soporteFecha: fecha } };
  }

  private async confirmar(
    operador: Operador,
    datos: { pedido: SolicitudDeCompletarSoporte; archivo: NuevoArchivo; vista: VistaDelKardex },
  ): Promise<AjusteDto> {
    const { almacen, consultasDeAjustes, reloj } = this.dependencias;
    const completable = await this.cargar(operador, datos.pedido);
    const { ajuste, linea } = completable;
    const antes = await consultasDeAjustes.obtener(ajuste.id);
    // El candado del artículo va antes de escribir `con_soporte` y de leer el costo (INV-SF G).
    await almacen.bloquear([linea.articuloId]);
    const hoy = await reloj.hoy(operador);
    const archivoAnterior = await this.guardar(completable, { nuevo: datos.archivo, hoy });
    const cambio = { ajusteId: ajuste.id, antes, lineaIds: [linea.id], archivoAnterior };
    await auditarLineas(this.dependencias, { ...cambio, accion: 'corregir', operacion: 'completar_soporte' });
    const avisos = await this.publicar(operador, { completable, hoy });
    return respuestaDelAjuste(this.dependencias, { ajusteId: ajuste.id, vista: datos.vista, avisos });
  }

  private async guardar(
    completable: Completable,
    { nuevo, hoy }: { nuevo: NuevoArchivo; hoy: string },
  ): Promise<HuellaDeArchivo | null> {
    const { soporteYFactura, archivos } = this.dependencias;
    const { ajuste, linea, soporte } = completable;
    const archivoId = await nuevo(linea);
    if (!archivoId) throw new SoporteNoCompletable();
    await soporteYFactura.cambiarSoporte(
      { ajusteId: ajuste.id, lineaId: linea.id },
      { ...soporte, soporteArchivoId: archivoId, conSoporte: true, soporteCompletadoEl: hoy },
    );
    const reemplazado = linea.soporteArchivoId && linea.soporteArchivoId !== archivoId;
    return reemplazado ? archivos.desligar(linea.id, linea.soporteArchivoId!) : null;
  }

  private async publicar(
    operador: Operador,
    { completable, hoy }: { completable: Completable; hoy: string },
  ): Promise<string[]> {
    const { ajuste, linea } = completable;
    const costo = (await this.dependencias.soporteYFactura.costosDeFaltantes([linea.id])).get(linea.id)!.costoQueFalta;
    const cambio = { ajusteId: ajuste.id, lineas: [{ linea, costo }], hoy, conSoporte: true };
    await this.dependencias.publicadorEventos.publicar(await eventosDeSoporte(this.dependencias, operador, cambio));
    const reclasifica = costo > 0n && linea.causa !== CAUSA_DE_MERMA;
    return reclasifica && esDeUnAnioAnterior(ajuste.fecha, hoy) ? [AVISO_DE_EJERCICIO_ANTERIOR] : [];
  }
}
