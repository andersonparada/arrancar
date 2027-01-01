import { CorreccionNoEncontrada } from '../../errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeCorreccion } from '../../../dominio/correccion.js';
import { correccionSegunLaVista, type CorreccionDto, type VistaDeCorrecciones } from '../../dto/correccion.dto.js';
import type { DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';
import { FichaDeLaPendiente } from './ficha-de-la-pendiente.js';

const MILISEGUNDOS_DE_UN_DIA = 86_400_000;

const diasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / MILISEGUNDOS_DE_UN_DIA);

export class ListarCorrecciones {
  constructor(private readonly dependencias: DependenciasDeCorrecciones) {}

  ejecutar(
    operador: Operador,
    filtros: { estado?: EstadoDeCorreccion; ordenId?: string },
    vista: VistaDeCorrecciones,
  ): Promise<CorreccionDto[]> {
    const { unidadDeTrabajo, correcciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await correcciones.listar(filtros)).map((correccion) => correccionSegunLaVista(correccion, vista)),
    );
  }
}

/** La ficha; la de una pendiente dice además lo que hace falta para aprobarla hoy. */
export class ObtenerCorreccion {
  private readonly pendiente: FichaDeLaPendiente;

  constructor(private readonly dependencias: DependenciasDeCorrecciones) {
    this.pendiente = new FichaDeLaPendiente(dependencias);
  }

  /** @throws CorreccionNoEncontrada */
  ejecutar(operador: Operador, correccionId: string, vista: VistaDeCorrecciones): Promise<CorreccionDto> {
    const { unidadDeTrabajo, correcciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const correccion = await correcciones.buscar(correccionId);
      if (!correccion) throw new CorreccionNoEncontrada();
      const diasDesdeElLote = diasEntre(correccion.fechaDelLote, await this.dependencias.reloj.hoy(operador));
      const dto = { ...correccionSegunLaVista(correccion, vista), diasDesdeElLote };
      if (correccion.estado !== 'pedida') return dto;
      return this.pendiente.completar(operador, { correccion, dto, vista });
    });
  }
}
