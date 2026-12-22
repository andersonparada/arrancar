import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { conLaFotoDelSistema } from '../../../dominio/diferencias-de-conteo.js';
import { ConteoInvalido } from '../../../dominio/errores-de-conteos.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { FichaDeConteoDto } from '../../dto/conteo.dto.js';
import { conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';

export class CerrarConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Cierra el conteo: fija en cada línea la foto del sistema (las cabezas que el hato tenía en esa finca, ese día y en el
   * mismo corte) y ya no se edita; se anula con su rastro. El conteo no da de alta ni de baja por sí solo.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws ConteoCerrado si ya no está abierto.
   * @throws ConteoInvalido si no tiene líneas.
   * @throws PeriodoCerradoEnGanaderia si la fecha cae dentro del cierre de Ganadería.
   */
  ejecutar(operador: Operador, conteoId: string): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, repositorio, consultas, hato, cierre, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      conteo.exigirAbierto();
      const { fecha, localidadId, alcance } = conteo.instantanea();
      exigirFechaNoFutura(fecha, await reloj.hoy(operador), 'Fecha del conteo');
      await cierre.exigirAbierto(fecha);
      const lineas = await repositorio.lineas(conteo.id);
      if (lineas.length === 0) throw new ConteoInvalido('Cuente al menos un corte antes de cerrar el conteo.');
      const foto = conLaFotoDelSistema(lineas, await hato.deLaFinca(localidadId, fecha), alcance);
      await repositorio.reemplazarLineas(conteo, foto);
      conteo.cerrar(new Date());
      await repositorio.guardarEstado(conteo);
      return consultas.obtener(conteoId);
    });
  }
}
