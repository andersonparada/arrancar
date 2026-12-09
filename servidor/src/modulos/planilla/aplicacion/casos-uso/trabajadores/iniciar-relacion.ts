import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DatosDeCondicion } from '../../../dominio/datos-de-condicion.js';
import type { DatosDeRelacion } from '../../../dominio/datos-de-relacion.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { RelacionConTraslape, RelacionEnOtroEstado } from '../../../dominio/errores-de-trabajador.js';
import { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import type { Trabajador } from '../../../dominio/trabajador.js';
import { exigirMayorDeEdad } from '../../../dominio/reglas-de-trabajador.js';
import type { FichaDeTrabajador, SolicitudDeCondicion, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { agregarCondicion } from '../condiciones/agregar-condicion.js';
import {
  fichaDe,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

interface Reingreso {
  trabajadorId: string;
  relacion: DatosDeRelacion;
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
      const propias = trabajador.instantanea();
      exigirMayorDeEdad(propias.fechaDeNacimiento, datos.fechaDeInicio);
      const tercero = await dependencias.terceros.obtener(propias.terceroId);
      const datosDeCondicion = await dependencias.preparador.preparar(
        { ...condicion, vigenteDesde: datos.fechaDeInicio },
        { ...vista, tieneNit: tercero.tieneNit },
      );
      const relacion = await this.abrirRelacion(operador, { trabajador, datos, datosDeCondicion });
      await dependencias.auditoria.registrar({
        recurso: RECURSO_DE_TRABAJADORES,
        registroId: trabajadorId,
        accion: 'crear',
        anterior: { relacion: relacion.instantanea() },
      });
      return fichaDe(dependencias, operador, { trabajadorId, vista });
    });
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
