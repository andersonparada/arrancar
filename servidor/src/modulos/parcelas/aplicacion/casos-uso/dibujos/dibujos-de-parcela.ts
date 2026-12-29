/** Lo común de los casos de uso de los dibujos. */
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDelDibujo } from '../../../dominio/dibujo/avisos-de-dibujo.js';
import { aCentesimasDeM2 } from '../../../dominio/superficie.js';
import type { DibujosDeParcelaDto } from '../../dto/dibujo.dto.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { tituloDeParcela } from './titulo-de-parcela.js';

export const RECURSO_DE_DIBUJOS = 'parcelas.dibujos';

/** Los dibujos de la parcela con sus avisos y la superficie del título. */
export async function dibujosDeParcela(
  dependencias: DependenciasDeParcelas,
  operador: Operador,
  parcelaId: string,
): Promise<DibujosDeParcelaDto> {
  const { consultas, dibujos, ligas, configuracion } = dependencias;
  const { latitud, longitud } = await consultas.obtener(parcelaId);
  const tituloM2 = await tituloDeParcela(ligas, parcelaId);
  const factores = await configuracion.factores(operador);
  const manzana = aCentesimasDeM2('1', { unidad: 'manzana', varasPorLadoDeCuerda: null }, factores) / 100;
  const referencias = { latitud, longitud, tituloM2, manzanaM2: manzana };
  return {
    tituloM2,
    dibujos: (await dibujos.listar(parcelaId)).map((dibujo) => ({
      ...dibujo,
      avisos: avisosDelDibujo(dibujo, referencias),
    })),
  };
}
