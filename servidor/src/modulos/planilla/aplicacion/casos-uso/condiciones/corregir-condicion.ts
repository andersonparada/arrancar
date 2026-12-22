import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { CondicionConRecibos } from '../../../dominio/errores-de-trabajador.js';
import type { DatosDeCondicion } from '../../../dominio/datos-de-condicion.js';
import type { Condicion } from '../../../dominio/condicion.js';
import type { Trabajador } from '../../../dominio/trabajador.js';
import type { FichaDeTrabajador, SolicitudDeCondicion, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  condicionExistente,
  fichaDe,
  RECURSO_DE_CONDICIONES,
  trabajadorDeLaCondicion,
  type DependenciasDeTrabajadores,
} from '../trabajadores/dependencias-de-trabajadores.js';
import { ubicarNovedadesDeDescuentos } from '../trabajadores/novedades-de-descuentos-de-la-persona.js';

interface CorreccionDeCondicion {
  condicionId: string;
  /** La fecha de vigencia no se cambia: otra fecha es otra condición. */
  solicitud: Omit<SolicitudDeCondicion, 'vigenteDesde'>;
  vista: VistaDelTrabajador;
}

interface PedidoDeCorreccion {
  operador: Operador;
  trabajador: Trabajador;
  solicitud: CorreccionDeCondicion['solicitud'];
  vista: VistaDelTrabajador;
}

export class CorregirCondicion {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Corrige una condición que todavía no tiene recibos. Cambia salario y conceptos, así que exige `montos.ver`; queda en
   * la auditoría permanente con el antes y el después.
   * @throws MontosSinPermiso si el usuario no ve montos.
   * @throws CondicionConRecibos si ya tiene recibos: se crea otra desde una fecha nueva.
   */
  ejecutar(operador: Operador, { condicionId, solicitud, vista }: CorreccionDeCondicion): Promise<FichaDeTrabajador> {
    if (!vista.verMontos) throw new MontosSinPermiso();
    const dependencias = this.dependencias;
    return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const condicion = await condicionExistente(dependencias.condiciones, condicionId);
      if (await dependencias.uso.condicionConRecibos(condicionId)) throw new CondicionConRecibos();
      const antes = await dependencias.consultas.condicion(condicionId);
      const trabajador = await trabajadorDeLaCondicion(dependencias, condicion);
      const datos = await this.corregir(condicion, { operador, trabajador, solicitud, vista });
      const despues = await dependencias.consultas.condicion(condicionId);
      await dependencias.auditoria.registrar({
        recurso: RECURSO_DE_CONDICIONES,
        registroId: condicionId,
        accion: 'corregir',
        anterior: { antes, despues },
      });
      const ficha = await fichaDe(dependencias, operador, { trabajadorId: trabajador.id.valor, vista });
      return { ...ficha, avisosDeCondicion: await dependencias.avisosDeCondicion.de(operador, datos, vista) };
    });
  }

  private async corregir(condicion: Condicion, pedido: PedidoDeCorreccion): Promise<DatosDeCondicion> {
    const { operador, trabajador, solicitud, vista } = pedido;
    const dependencias = this.dependencias;
    const propias = condicion.instantanea();
    const tercero = await dependencias.terceros.obtener(trabajador.instantanea().terceroId);
    const datos = await dependencias.preparador.preparar(
      { ...solicitud, vigenteDesde: propias.vigenteDesde },
      {
        ...vista,
        tieneNit: tercero.tieneNit,
        previos: new Set(propias.conceptos.map(({ conceptoId }) => conceptoId)),
        puestoPrevio: propias.puestoId,
      },
    );
    condicion.corregir(datos);
    await dependencias.condiciones.guardar(condicion);
    if (propias.vigenteHasta === null) await this.reubicar(operador, trabajador, datos);
    return datos;
  }

  /** La condición vigente manda en el alcance de la ficha y de sus relaciones. */
  private async reubicar(
    operador: Operador,
    trabajador: Trabajador,
    ubicacion: { localidadId: string; grupoDePagoId: string },
  ): Promise<void> {
    const { localidadId, grupoDePagoId } = ubicacion;
    trabajador.ubicar({ localidadId, grupoDePagoId });
    await this.dependencias.trabajadores.guardar(trabajador);
    await this.dependencias.relaciones.ubicarTodasDe(trabajador.id.valor, { localidadId, grupoDePagoId });
    await ubicarNovedadesDeDescuentos(this.dependencias, operador, trabajador.id.valor);
  }
}
