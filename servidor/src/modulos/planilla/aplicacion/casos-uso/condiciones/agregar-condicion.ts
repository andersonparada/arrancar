import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Condicion } from '../../../dominio/condicion.js';
import type { DatosDeCondicion } from '../../../dominio/datos-de-condicion.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import type { Trabajador } from '../../../dominio/trabajador.js';
import { ubicarNovedadesDeDescuentos } from '../trabajadores/novedades-de-descuentos-de-la-persona.js';
import type { DependenciasDeTrabajadores } from '../trabajadores/dependencias-de-trabajadores.js';

/**
 * Agrega la condición al final de la relación: cierra la vigente el día anterior, crea la nueva y pone la localidad y el
 * grupo de la nueva en la ficha y en sus relaciones (el alcance sigue a la condición vigente). Corre dentro de la unidad
 * de trabajo del caso de uso que la llama.
 * @throws CondicionConTraslape si la nueva no empieza después de la vigente.
 * @throws TrabajadorInvalido si la fecha cae fuera de la relación.
 */
export async function agregarCondicion(
  dependencias: Pick<DependenciasDeTrabajadores, 'condiciones' | 'relaciones' | 'trabajadores' | 'politica'>,
  entrada: { operador: Operador; trabajador: Trabajador; relacion: RelacionLaboral; datos: DatosDeCondicion },
): Promise<Condicion> {
  const { condiciones, relaciones, trabajadores } = dependencias;
  const { operador, trabajador, relacion, datos } = entrada;
  const vigente = await condiciones.vigenteDe(relacion.id.valor);
  if (vigente) {
    vigente.cerrarAntesDe(datos.vigenteDesde);
    await condiciones.guardarVigencia(vigente);
  }
  const { fechaDeInicio, fechaDeFin } = relacion.instantanea();
  const condicion = Condicion.crear(Identificador.desde(operador.empresaId), {
    relacionId: relacion.id.valor,
    relacion: { fechaDeInicio, fechaDeFin },
    datos,
  });
  await condiciones.agregar(condicion);
  const ubicacion = { localidadId: datos.localidadId, grupoDePagoId: datos.grupoDePagoId };
  trabajador.ubicar(ubicacion);
  await trabajadores.guardar(trabajador);
  await relaciones.ubicarTodasDe(trabajador.id.valor, ubicacion);
  await ubicarNovedadesDeDescuentos(dependencias, operador, trabajador.id.valor);
  return condicion;
}
