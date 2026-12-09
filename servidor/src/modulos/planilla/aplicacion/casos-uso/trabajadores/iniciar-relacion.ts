import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DatosDeCondicion } from '../../../dominio/datos-de-condicion.js';
import type { DatosDeRelacion } from '../../../dominio/datos-de-relacion.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { RelacionConTraslape, RelacionEnOtroEstado } from '../../../dominio/errores-de-trabajador.js';
import { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import type { Trabajador } from '../../../dominio/trabajador.js';
import { exigirMayorDeEdad } from '../../../dominio/reglas-de-trabajador.js';
import type {
  FichaDeTrabajador,
  SolicitudDeCondicion,
  SolicitudDeRelacion,
  VistaDelTrabajador,
} from '../../dto/trabajador.dto.js';
import { antiguedadPropuesta } from './antiguedad-propuesta.js';
import { agregarCondicion } from '../condiciones/agregar-condicion.js';
import {
  fichaDe,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

interface Reingreso {
  trabajadorId: string;
  relacion: SolicitudDeRelacion;
  condicion: Omit<SolicitudDeCondicion, 'vigenteDesde'>;
  vista: VistaDelTrabajador;
}

export class IniciarRelacion {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Reingreso: otra relación laboral con su primera condición. La antigüedad cuenta desde la relación vigente. Queda
   * en la auditoría con la relación nueva.
   * @throws RelacionEnOtroEstado si la persona ya tiene una relación vigente.
   * @throws RelacionConTraslape si empieza antes de que termine la anterior.
   * @throws EdadMinima, TrabajadorInvalido o MontosSinPermiso si un dato no cumple.
   */
  ejecutar(operador: Operador, reingreso: Reingreso): Promise<FichaDeTrabajador> {
    const { trabajadorId, relacion: datos, condicion, vista } = reingreso;
    if (!vista.verMontos) throw new MontosSinPermiso();
    const dependencias = this.dependencias;
    return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const trabajador = await trabajadorExistente(dependencias.trabajadores, trabajadorId);
      await this.exigirReingresable(trabajadorId, datos.fechaDeInicio);
      const datosDeCondicion = await this.condicionDelReingreso(trabajador, { datos, condicion, vista });
      const antiguedadDesde = await this.antiguedadDeLaRelacion(operador, {
        trabajadorId,
        solicitada: datos,
        condicion,
      });
      const relacion = await this.abrirRelacion(operador, {
        trabajador,
        datos: { ...datos, antiguedadDesde },
        datosDeCondicion,
      });
      await this.auditar(trabajadorId, relacion);
      return fichaDe(dependencias, operador, { trabajadorId, vista });
    });
  }

  private auditar(trabajadorId: string, relacion: RelacionLaboral): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_TRABAJADORES,
      registroId: trabajadorId,
      accion: 'crear',
      anterior: { relacion: relacion.instantanea() },
    });
  }

  /** Revisa la edad y arma la primera condición de la relación nueva. */
  private async condicionDelReingreso(
    trabajador: Trabajador,
    { datos, condicion, vista }: Pick<Reingreso, 'condicion' | 'vista'> & { datos: SolicitudDeRelacion },
  ): Promise<DatosDeCondicion> {
    const propias = trabajador.instantanea();
    exigirMayorDeEdad(propias.fechaDeNacimiento, datos.fechaDeInicio);
    const tercero = await this.dependencias.terceros.obtener(propias.terceroId);
    return this.dependencias.preparador.preparar(
      { ...condicion, vigenteDesde: datos.fechaDeInicio },
      { ...vista, tieneNit: tercero.tieneNit },
    );
  }

  /** La que pide el usuario; si no, la propuesta por las cuatro condiciones de §23.7.4. */
  private async antiguedadDeLaRelacion(
    operador: Operador,
    {
      trabajadorId,
      solicitada,
      condicion,
    }: { trabajadorId: string; solicitada: SolicitudDeRelacion; condicion: Reingreso['condicion'] },
  ): Promise<string> {
    if (solicitada.antiguedadDesde !== null) return solicitada.antiguedadDesde;
    const puesto = await this.dependencias.puestos.obtener(condicion.puestoId);
    const propuesta = await antiguedadPropuesta(this.dependencias, operador, {
      trabajadorId,
      fechaDeInicio: solicitada.fechaDeInicio,
      naturalezaDelPuesto: puesto.naturalezaDeLaLabor,
    });
    return propuesta.antiguedadDesde;
  }

  private async exigirReingresable(trabajadorId: string, fechaDeInicio: string): Promise<void> {
    const ultima = await this.dependencias.relaciones.ultimaDe(trabajadorId);
    if (ultima?.vigente) throw new RelacionEnOtroEstado('La persona ya tiene una relación laboral vigente.');
    const fin = ultima?.instantanea().fechaDeFin ?? null;
    if (fin !== null && fechaDeInicio <= fin) throw new RelacionConTraslape();
  }

  /** La relación nueva con su primera condición; la persona vuelve a estar activa. */
  private async abrirRelacion(
    operador: Operador,
    {
      trabajador,
      datos,
      datosDeCondicion,
    }: { trabajador: Trabajador; datos: DatosDeRelacion; datosDeCondicion: DatosDeCondicion },
  ): Promise<RelacionLaboral> {
    const relacion = RelacionLaboral.crear(Identificador.desde(operador.empresaId), {
      trabajadorId: trabajador.id.valor,
      datos,
      ubicacion: { localidadId: datosDeCondicion.localidadId, grupoDePagoId: datosDeCondicion.grupoDePagoId },
    });
    await this.dependencias.relaciones.agregar(relacion);
    trabajador.marcarActivo(true);
    await agregarCondicion(this.dependencias, { operador, trabajador, relacion, datos: datosDeCondicion });
    return relacion;
  }
}
