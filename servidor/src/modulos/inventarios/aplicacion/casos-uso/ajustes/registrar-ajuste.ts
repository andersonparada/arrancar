import { randomUUID } from 'node:crypto';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esSobrante, pideSoporte, type LineaDeAjusteEscrita } from '../../../dominio/ajuste.js';
import { DocumentoInvalido, ElementoInactivo, FechaAnteriorAlInicio } from '../../../dominio/errores-de-kardex.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import { revisarFechaDeSoporte } from '../../../dominio/soporte-de-faltante.js';
import { avisosAlRegistrar } from '../../../dominio/regla-de-iva.js';
import {
  ajusteSegunLaVista,
  type AjusteDto,
  type SolicitudDeAjuste,
  type VistaDelAjuste,
} from '../../dto/ajuste.dto.js';
import type { AjusteGuardado, LineaDeAjusteGuardada } from '../../puertos/repositorio-de-ajustes.js';
import { avisosDeLoYaFacturado } from '../soporte-y-factura/avisos-al-corregir-facturado.js';
import { AprobadorDeAjuste } from './aprobador-de-ajuste.js';
import { CORRELATIVO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';
import { ReferenciaDeCosto } from './referencia-de-costo.js';
import { ResolutorDeLineasDeAjuste } from './resolutor-de-lineas-de-ajuste.js';

const SIN_PERMISO_DE_APROBAR =
  'La empresa no pide aprobación: para registrar un ajuste necesita también el permiso de aprobar.';

/** El ajuste manual tal como se guarda: por aprobar, con las líneas ya en la unidad base y numeradas desde 1. */
function ajusteNuevo(datos: {
  numero: number;
  solicitud: SolicitudDeAjuste;
  lineas: readonly LineaDeAjusteEscrita[];
  creadoPor: string;
}): AjusteGuardado {
  const { numero, solicitud, lineas, creadoPor } = datos;
  return {
    id: randomUUID(),
    numero,
    fecha: solicitud.fecha,
    bodegaId: solicitud.bodegaId,
    origen: 'manual',
    conteoId: null,
    estado: 'por_aprobar',
    creadoPor,
    observaciones: textoOpcional(solicitud.observaciones, 'Observaciones', 500),
    lineas: lineas.map(lineaNueva),
  };
}

/** Una línea escrita como se guarda: aún sin archivo de soporte, y con el costo escrito de un sobrante si lo hay. */
const lineaNueva = ({ costoManual, ...linea }: LineaDeAjusteEscrita, indice: number): LineaDeAjusteGuardada => ({
  ...linea,
  id: randomUUID(),
  orden: indice + 1,
  soporteArchivoId: null,
  soporteFecha: linea.soporteFecha ?? null,
  costoTotal: costoManual,
  requiereFactura: false,
});

export class RegistrarAjuste {
  private readonly resolutor: ResolutorDeLineasDeAjuste;
  private readonly aprobador: AprobadorDeAjuste;
  private readonly referencia: ReferenciaDeCosto;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.resolutor = new ResolutorDeLineasDeAjuste(dependencias);
    this.referencia = new ReferenciaDeCosto(dependencias);
    this.aprobador = new AprobadorDeAjuste(dependencias);
  }

  /**
   * Registra un ajuste de faltantes y sobrantes (§6.9): nace por aprobar y no mueve nada. Si la empresa apagó la
   * aprobación (`inventarios.ajustes.requiere_aprobacion`), lo aprueba en el mismo paso, y entonces quien lo registra
   * necesita también el permiso de aprobar. Publica `ajuste_aprobado` al confirmar, si se aprobó.
   * @throws AccesoDenegado si se aprueba al registrar y le falta el permiso de aprobar.
   * @throws AjusteInvalido, RecursoNoEncontrado, ElementoInactivo, DocumentoInvalido, FechaAnteriorAlInicio.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeAjuste, vista: VistaDelAjuste): Promise<AjusteDto> {
    const { unidadDeTrabajo, publicadorEventos, consultasDeAjustes, politica } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const { requiereAprobacion } = await politica.paraEmpresa(operador);
      if (!requiereAprobacion && !vista.puedeAprobar) throw new AccesoDenegado(SIN_PERMISO_DE_APROBAR);
      const { ajuste, avisos } = await this.guardar(operador, solicitud);
      const aprobado = await this.aprobarSiCorresponde(operador, ajuste, requiereAprobacion);
      const dto = await consultasDeAjustes.obtener(ajuste.id);
      await publicadorEventos.publicar(aprobado?.eventos ?? []);
      const facturado = aprobado ? await avisosDeLoYaFacturado(this.dependencias, ajuste.lineas) : [];
      return { ...dto, avisos: [...new Set([...avisos, ...(aprobado?.avisos ?? []), ...facturado])] };
    });
    return ajusteSegunLaVista(dto, vista);
  }

  /**
   * Sin aprobación se aprueba al registrar, salvo que haya un faltante de causa exceptuada: su soporte (el archivo)
   * se sube después de registrar, y aprobarlo antes lo mandaría al IVA aunque tenga acta (§6.8). Ese queda por aprobar.
   */
  private async aprobarSiCorresponde(operador: Operador, ajuste: AjusteGuardado, requiereAprobacion: boolean) {
    if (requiereAprobacion || ajuste.lineas.some(pideSoporte)) return null;
    return this.aprobador.aprobar(operador, ajuste);
  }

  private async guardar(operador: Operador, solicitud: SolicitudDeAjuste) {
    const { correlativos, ajustes, fiscal } = this.dependencias;
    await this.revisarBodegaYFecha(operador, solicitud);
    const { lineas } = await this.resolutor.resolver(solicitud.lineas, solicitud.bodegaId);
    const hoy = await this.dependencias.reloj.hoy(operador);
    for (const linea of lineas) {
      revisarFechaDeSoporte({ numero: linea.soporteNumero, fecha: linea.soporteFecha ?? null }, hoy);
    }
    const { numero } = await correlativos.siguiente(CORRELATIVO_DE_AJUSTES, solicitud.fecha);
    const sinSobras = await this.referencia.sinElCostoQueSeIgnora(operador, { lineas, fecha: solicitud.fecha });
    const ajuste = ajusteNuevo({ numero, solicitud, lineas: sinSobras, creadoPor: operador.usuarioId });
    await ajustes.agregar(ajuste);
    const causas = lineas.filter((linea) => !esSobrante(linea)).map((linea) => linea.causa);
    return { ajuste, avisos: avisosAlRegistrar(await fiscal.regimenDeIvaEn(solicitud.fecha), causas) };
  }

  private async revisarBodegaYFecha(operador: Operador, { bodegaId, fecha }: SolicitudDeAjuste): Promise<void> {
    const { catalogos, reloj, cargaInicial } = this.dependencias;
    const bodega = await catalogos.bodega(bodegaId);
    if (!bodega) throw new RecursoNoEncontrado('La bodega');
    if (!bodega.activo) throw new ElementoInactivo(`La bodega ${bodega.nombre}`);
    if (fecha > (await reloj.hoy(operador))) throw new DocumentoInvalido('La fecha no puede ser futura.');
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    if (fechaDeInicio && fecha < fechaDeInicio) throw new FechaAnteriorAlInicio(fechaDeInicio);
  }
}
