import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import type { DatosDeCuadrilla } from '../dominio/cuadrillas/datos-de-cuadrilla.js';
import { CuadrillaInvalida } from '../dominio/cuadrillas/errores-de-cuadrilla.js';
import { exigirConceptoDeLaClase } from '../dominio/reglas-de-novedad.js';
import type { ReferenciasDeCuadrilla } from './puertos/puertos-de-cuadrillas.js';
import type { ConsultasDeUbicacion } from './puertos/puertos-de-la-ficha.js';

export interface DependenciasDelPreparadorDeCuadrilla {
  referencias: ReferenciasDeCuadrilla;
  ubicacion: ConsultasDeUbicacion;
  reloj: Reloj;
}

interface Revision {
  operador: ContextoEmpresa;
  datos: DatosDeCuadrilla;
  /** Al editar: lo que no cambió no se vuelve a revisar, aunque hoy esté inactivo. */
  previos: DatosDeCuadrilla | null;
}

/**
 * Revisa lo que la cuadrilla referencia, con las mismas reglas de ubicación que el alta de una persona: así no falla
 * después, al repartir.
 */
export class PreparadorDeCuadrilla {
  constructor(private readonly dependencias: DependenciasDelPreparadorDeCuadrilla) {}

  /** @throws RecursoNoEncontrado, CuadrillaInvalida o ConceptoNoSirveParaLaNovedad */
  async revisar(revision: Revision): Promise<void> {
    await this.revisarUbicacion(revision);
    if (revision.datos.clase === 'contratista') return this.revisarContratista(revision);
    await this.revisarPuesto(revision);
    await this.revisarConcepto(revision);
    await this.revisarEncargado(revision);
  }

  private async revisarUbicacion({ datos, previos }: Revision): Promise<void> {
    const { localidadId, grupoDePagoId } = datos;
    if (previos?.localidadId === localidadId && previos.grupoDePagoId === grupoDePagoId) return;
    const localidad = await this.dependencias.ubicacion.localidad(localidadId);
    if (!localidad) throw new RecursoNoEncontrado('La localidad');
    if (!localidad.activa) throw new CuadrillaInvalida('La localidad está inactiva.', 'localidadId');
    if (grupoDePagoId !== null) await this.revisarGrupo(grupoDePagoId, localidadId);
  }

  private async revisarGrupo(grupoDePagoId: string, localidadId: string): Promise<void> {
    const grupo = await this.dependencias.ubicacion.grupo(grupoDePagoId);
    if (!grupo) throw new RecursoNoEncontrado('El grupo de pago');
    if (!grupo.activa) throw new CuadrillaInvalida('El grupo de pago está inactivo.', 'grupoDePagoId');
    if (grupo.localidadId !== null && grupo.localidadId !== localidadId) {
      throw new CuadrillaInvalida('El grupo de pago es de otra localidad.', 'grupoDePagoId');
    }
  }

  private async revisarPuesto({ datos, previos }: Revision): Promise<void> {
    if (datos.puestoId === null || datos.puestoId === previos?.puestoId) return;
    const puesto = await this.dependencias.referencias.puesto(datos.puestoId);
    if (!puesto) throw new RecursoNoEncontrado('El puesto');
    if (!puesto.activo) throw new CuadrillaInvalida('El puesto está inactivo: elija otro.', 'puestoId');
  }

  private async revisarConcepto({ datos, previos }: Revision): Promise<void> {
    const id = datos.conceptoDeUnidadesId;
    if (id === null || id === previos?.conceptoDeUnidadesId) return;
    const concepto = await this.dependencias.referencias.concepto(id);
    if (!concepto) throw new RecursoNoEncontrado('El concepto');
    exigirConceptoDeLaClase('unidades', concepto);
  }

  private async revisarEncargado({ operador, datos, previos }: Revision): Promise<void> {
    const id = datos.encargadoTrabajadorId;
    if (id === null || id === previos?.encargadoTrabajadorId) return;
    const hoy = await this.dependencias.reloj.hoy(operador);
    if (!(await this.dependencias.referencias.tieneRelacionVigente(id, hoy))) {
      throw new CuadrillaInvalida('El encargado no tiene una relación laboral vigente.', 'encargadoTrabajadorId');
    }
  }

  private async revisarContratista({ datos, previos }: Revision): Promise<void> {
    const id = datos.contratistaTerceroId;
    if (id === null || id === previos?.contratistaTerceroId) return;
    if (!(await this.dependencias.referencias.esContratistaActivo(id))) {
      throw new CuadrillaInvalida('Elija un contratista activo de Terceros.', 'contratistaTerceroId');
    }
  }
}
