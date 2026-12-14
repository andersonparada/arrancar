import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirDentroDeLaVida } from '../../../dominio/vida-del-animal.js';
import type { ControlLecheroDto, SolicitudDeCorreccionDeControl } from '../../dto/leche.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { AutorizadorDeRetiroDeLeche } from './autorizador-de-retiro-de-leche.js';
import { controlExistente, type DependenciasDeControles } from './dependencias-de-leche.js';

interface Correccion {
  controlId: string;
  solicitud: SolicitudDeCorreccionDeControl;
}

export class CorregirControlLechero {
  private readonly autorizador: AutorizadorDeRetiroDeLeche;

  constructor(private readonly dependencias: DependenciasDeControles) {
    this.autorizador = new AutorizadorDeRetiroDeLeche(dependencias);
  }

  /**
   * Corrige la fecha, los litros o el destino; queda en la auditoría (`corregir`) cómo estaba. Si la corrección deja
   * la leche en venta con la hembra en retiro, pide lo mismo que registrar (motivo y permiso de forzar).
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws LecheInvalida, FechaFutura, EventoFueraDeLaVida o CambioSinEfecto si no cumple las reglas.
   * @throws LecheEnRetiro, MotivoMuyCorto o AccesoDenegado si la hembra está en retiro y no se puede forzar.
   * @throws RecursoDuplicado si la hembra ya tiene otro control en la nueva fecha.
   */
  ejecutar(operador: Operador, { controlId, solicitud }: Correccion): Promise<ControlLecheroDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, animales, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const control = await controlExistente(repositorio, controlId);
      const { hembraId } = control.instantanea();
      const { fechaDeAlta } = (await animalExistente(animales, hembraId)).instantanea();
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del control');
      exigirDentroDeLaVida(solicitud.fecha, { fechaDeAlta }, 'El control lechero');
      const autorizacion = await this.autorizador.revisar(operador, { ...solicitud, hembraId });
      const anterior = await consultas.obtenerControl(controlId);
      control.corregir({ ...solicitud, retiroForzado: autorizacion !== null });
      await repositorio.guardar(control);
      await auditoria.registrar({ recurso: 'ganaderia.leche', registroId: controlId, accion: 'corregir', anterior });
      if (autorizacion) await this.autorizador.registrar(operador, autorizacion, { controlId, hembraId });
      return consultas.obtenerControl(controlId);
    });
  }
}
