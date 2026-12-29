import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Posicion } from '../../../dominio/dibujo/proyeccion.js';
import { parcelaExistente, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';

/**
 * El punto de la parcela, leído con RLS en una transacción corta: lo que sigue (leer o convertir) se hace fuera.
 * @throws RecursoNoEncontrado si la parcela no existe o el operador no la ve.
 */
export function puntoDeLaParcela(
  { unidadDeTrabajo, repositorio, consultas }: DependenciasDeParcelas,
  operador: Operador,
  parcelaId: string,
): Promise<Posicion | null> {
  return unidadDeTrabajo.ejecutar(operador, async () => {
    await parcelaExistente(repositorio, parcelaId);
    const { latitud, longitud } = await consultas.obtener(parcelaId);
    return latitud === null || longitud === null ? null : [Number(longitud), Number(latitud)];
  });
}
