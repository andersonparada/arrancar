import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { AlmacenDelKardex } from '../../puertos/almacen-del-kardex.js';
import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { validarConversiones } from '../../../dominio/conversion.js';
import { datosDeArticulo } from '../../datos-de-articulo.js';
import type { ArticuloDto, SolicitudDeArticulo } from '../../dto/articulo.dto.js';
import { exigirCambioPermitido } from './guardias-de-actualizacion.js';
import { articuloExistente, type DependenciasDeArticulos } from './dependencias-de-articulos.js';

/** Además de lo de los artículos: el candado del kardex y saber si la cuenta lleva Contabilidad. */
export interface DependenciasDeActualizacion extends DependenciasDeArticulos {
  almacen: Pick<AlmacenDelKardex, 'bloquear'>;
  modulosActivos: ModulosActivosDeLaCuenta;
}

interface CambioDeArticulo {
  articuloId: string;
  solicitud: SolicitudDeArticulo;
}

export class ActualizarArticulo {
  constructor(private readonly dependencias: DependenciasDeActualizacion) {}

  /**
   * Inactivar y reactivar quedan en la auditoría. Si cambia la unidad base, las conversiones del artículo se
   * revisan con la nueva. Con movimientos, la unidad base y si maneja lotes quedan fijas; con existencias no se inactiva.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws UnidadBaseFija si tiene movimientos y cambia su unidad base o si maneja lotes.
   * @throws ArticuloConExistencias si tiene existencias y se inactiva.
   * @throws TipoDeInventarioFijo si cambia el tipo con existencias y la cuenta lleva Contabilidad.
   * @throws ConversionInvalida si la nueva unidad base ya es una de sus conversiones.
   */
  ejecutar(operador: Operador, { articuloId, solicitud }: CambioDeArticulo): Promise<ArticuloDto> {
    const { unidadDeTrabajo, repositorio, consultas, conversiones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const articulo = await articuloExistente(repositorio, articuloId);
      await consultas.exigirReferencias(solicitud);
      const anterior = await consultas.obtener(articuloId);
      await this.exigirPermitido(operador, { anterior, solicitud });
      validarConversiones(solicitud.unidadBaseId, await conversiones.listar(articuloId));
      articulo.cambiarDatos(datosDeArticulo(solicitud));
      await repositorio.guardar(articulo);
      await this.auditar(anterior, solicitud);
      return consultas.obtener(articuloId);
    });
  }

  /** «Es perecedero» cambia qué pide el IVA al faltar: queda quién lo cambió y cómo estaba. */
  private async auditar(anterior: ArticuloDto, solicitud: SolicitudDeArticulo): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'inventarios.articulos', registroId: anterior.id, anterior };
    await auditarCambioDeEstado(auditoria, {
      ...entrada,
      activoAntes: anterior.activo,
      activoDespues: solicitud.activo,
    });
    const perecedero = solicitud.esPerecedero ?? anterior.esPerecedero;
    if (perecedero !== anterior.esPerecedero) await auditoria.registrar({ ...entrada, accion: 'corregir' });
  }

  private async exigirPermitido(
    operador: Operador,
    cambio: { anterior: ArticuloDto; solicitud: SolicitudDeArticulo },
  ): Promise<void> {
    const { almacen, modulosActivos, uso } = this.dependencias;
    // Con el candado, ningún movimiento entra entre la revisión y el cambio.
    await almacen.bloquear([cambio.anterior.id]);
    const activos = await modulosActivos.activosPara(operador.cuentaId);
    await exigirCambioPermitido(uso, { ...cambio, llevaContabilidad: activos.has('contabilidad') });
  }
}
