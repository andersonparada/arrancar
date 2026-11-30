import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { InventarioEnCursoEnLaLocalidad, InventarioInvalido } from '../../../dominio/errores-de-inventario.js';
import { Inventario } from '../../../dominio/inventario.js';
import { lineaPendiente } from '../../../dominio/linea-de-inventario.js';
import type { InventarioDto, SolicitudDeInventario } from '../../dto/inventario.dto.js';
import { CORRELATIVO_DE_INVENTARIOS, type DependenciasDeInventarios } from './dependencias-de-inventarios.js';

export class AbrirInventario {
  constructor(private readonly dependencias: DependenciasDeInventarios) {}

  /**
   * Abre el inventario de una localidad (o de toda la empresa) y copia la lista esperada: los activos, bienes de control
   * y de terceros que no se han dado de baja, con su cantidad de hoy. Le asigna su número.
   * @throws RecursoNoEncontrado si la localidad no existe.
   * @throws InventarioInvalido si la localidad está inactiva, la fecha es futura o faltan los participantes.
   * @throws InventarioEnCursoEnLaLocalidad si ya hay uno en curso para esa localidad.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeInventario): Promise<InventarioDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.abrir(operador, solicitud));
  }

  private async abrir(operador: Operador, solicitud: SolicitudDeInventario): Promise<InventarioDto> {
    const { reloj, correlativos, repositorio, consultas, activosDelInventario } = this.dependencias;
    const localidadId = solicitud.localidadId ?? null;
    await this.exigirLocalidadLibre(localidadId);
    const hoy = await reloj.hoy(operador);
    const fechaDeInicio = solicitud.fechaDeInicio ?? hoy;
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_INVENTARIOS, fechaDeInicio);
    const entrada = { empresaId: Identificador.desde<'Empresa'>(operador.empresaId), numero, anioDeNumero: anio };
    const { participantes, observaciones = null } = solicitud;
    const inventario = Inventario.abrir(entrada, { localidadId, fechaDeInicio, participantes, observaciones }, hoy);
    const esperados = await activosDelInventario.esperados(localidadId);
    const inventarioId = inventario.id.valor;
    const lineas = esperados.map(({ activoId, cantidad }) => lineaPendiente({ inventarioId, activoId, cantidad }));
    await repositorio.agregar(inventario, lineas);
    return consultas.obtener(inventarioId);
  }

  private async exigirLocalidadLibre(localidadId: string | null): Promise<void> {
    const { ubicaciones, repositorio } = this.dependencias;
    if (localidadId) {
      const localidad = await ubicaciones.localidad(localidadId);
      if (!localidad) throw new RecursoNoEncontrado('La localidad');
      if (!localidad.activo) throw new InventarioInvalido('La localidad está inactiva.');
    }
    const enCurso = await repositorio.numeroEnCurso(localidadId);
    if (enCurso !== null) throw new InventarioEnCursoEnLaLocalidad(enCurso);
  }
}
