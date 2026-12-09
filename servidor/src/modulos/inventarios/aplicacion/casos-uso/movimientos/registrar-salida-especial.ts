import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { reglaDeIva, type ResultadoDeIva } from '../../../dominio/regla-de-iva.js';
import {
  avisosDeSalidaEspecial,
  felValida,
  planDeSalidaEspecial,
  type FelDeSalidaEspecial,
} from '../../../dominio/salida-especial.js';
import type { DocumentoDto, SolicitudDeSalidaEspecial, VistaDelKardex } from '../../dto/documento.dto.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { eventoDeSalidaEspecial } from '../../kardex/eventos-del-kardex.js';
import { RegistradorDeDocumento, type ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { DatosFiscalesParaIva } from '../../puertos/entorno-de-ajustes.js';

/** Lo que usan las salidas especiales: el kardex y el régimen de IVA de la empresa, que vive en el Libro de compras. */
export interface DependenciasDeSalidasEspeciales extends DependenciasDelKardex {
  fiscal: DatosFiscalesParaIva;
}

interface SalidaGuardada {
  registro: ResultadoDeRegistro;
  articulos: ReadonlyMap<string, ArticuloParaMovimiento>;
  iva: ResultadoDeIva;
  dto: DocumentoDto;
}

export class RegistrarSalidaEspecial {
  private readonly registrador: RegistradorDeDocumento;
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeSalidasEspeciales) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /**
   * Una salida especial (§6.6): retiro del dueño, donación o muestra, con soporte. El costo lo pone el método; calcula
   * si requiere factura según el régimen de IVA de la empresa a esa fecha (§6.8) y avisa con el costo mínimo de la
   * base. La FEL se puede anotar al guardar o después. Publica `salida_especial` al confirmar.
   * @throws DocumentoInvalido si falta el soporte, la causa no es válida o la FEL viene incompleta.
   * @throws RecursoNoEncontrado, ElementoInactivo, ExistenciaNegativa, MesCerrado, FechaAnteriorAlInicio, LoteObligatorio.
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeSalidaEspecial,
    vista: VistaDelKardex,
  ): Promise<DocumentoDto> {
    const fel = felValida(solicitud.serieFel, solicitud.numeroFel, solicitud.autorizacionFel);
    const { iva, dto } = await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const guardada = await this.guardar(operador, { solicitud, fel });
      await this.publicar(operador, { guardada, fel });
      return guardada;
    });
    const generador = iva.requiereFactura
      ? avisosDeSalidaEspecial({ causa: solicitud.causa, costoTotal: vista.verCostos ? dto.costoTotal : null })
      : [];
    return documentoSegunLaVista({ ...dto, avisos: [...iva.avisos, ...generador] }, vista);
  }

  private publicar(
    operador: Operador,
    { guardada, fel }: { guardada: SalidaGuardada; fel: FelDeSalidaEspecial | null },
  ): Promise<void> {
    const { registro, articulos } = guardada;
    const documento = { ...registro.documento, ...(fel ?? {}) };
    return this.dependencias.publicadorEventos.publicar([
      eventoDeSalidaEspecial({
        empresaId: operador.empresaId,
        documento,
        movimientos: registro.movimientos,
        articulos,
      }),
      ...registro.eventosDeRecalculo,
    ]);
  }

  private async guardar(
    operador: Operador,
    { solicitud, fel }: { solicitud: SolicitudDeSalidaEspecial; fel: FelDeSalidaEspecial | null },
  ): Promise<SalidaGuardada> {
    const { almacen, fiscal, documentos, consultas } = this.dependencias;
    await almacen.bloquear(solicitud.renglones.map((renglon) => renglon.articuloId));
    const resueltos = await this.resolutor.resolver(solicitud.renglones);
    const iva = reglaDeIva(await fiscal.regimenDeIvaEn(solicitud.fecha), {
      tipo: 'salida_especial',
      causa: solicitud.causa,
    });
    const renglones = resueltos.renglones;
    const plan = planDeSalidaEspecial({ ...solicitud, renglones, requiereFactura: iva.requiereFactura });
    const registro = await this.registrador.registrar(operador, { plan, articulos: resueltos.articulos });
    if (fel) await documentos.ponerFel(registro.documento.id, fel);
    const dto = await consultas.documento(registro.documento.id);
    return { registro, articulos: resueltos.articulos, iva, dto };
  }
}
