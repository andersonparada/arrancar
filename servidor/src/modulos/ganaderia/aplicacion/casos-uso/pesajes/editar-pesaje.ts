import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirDentroDeLaVida } from '../../../dominio/vida-del-animal.js';
import type { PesajeDto, SolicitudDeEdicionDePesaje } from '../../dto/pesaje.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { pesajeExistente, type DependenciasDePesajes } from './dependencias-de-pesajes.js';

export class EditarPesaje {
  constructor(private readonly dependencias: DependenciasDePesajes) {}

  /**
   * Corrige la fecha, el peso, el método o la condición corporal de un pesaje. Deja en la auditoría (`corregir`) cómo
   * estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws PesajeInvalido, FechaFutura, EventoFueraDeLaVida o CambioSinEfecto si no cumple las reglas.
   * @throws RecursoDuplicado si el animal ya tiene otro pesaje en la nueva fecha.
   */
  ejecutar(operador: Operador, pesajeId: string, solicitud: SolicitudDeEdicionDePesaje): Promise<PesajeDto> {
    const { unidadDeTrabajo, repositorio, consultas, animales, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pesaje = await pesajeExistente(repositorio, pesajeId);
      const animal = await animalExistente(animales, pesaje.instantanea().animalId);
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del pesaje');
      exigirDentroDeLaVida(solicitud.fecha, animal.instantanea(), 'El pesaje');
      const anterior = await consultas.obtener(pesajeId);
      pesaje.corregir(solicitud);
      await repositorio.guardar(pesaje);
      await auditoria.registrar({ recurso: 'ganaderia.pesajes', registroId: pesajeId, accion: 'corregir', anterior });
      return consultas.obtener(pesajeId);
    });
  }
}
