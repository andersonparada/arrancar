import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Punto } from '../../../dominio/dibujo/proyeccion.js';
import { leerTabla, type LecturaDeSistema } from '../../../dominio/dibujo/tabla-de-coordenadas.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { puntoDeLaParcela } from './punto-de-la-parcela.js';

/** Primer paso de una tabla de coordenadas: cómo quedaría con cada sistema. No guarda nada. */
export class ConvertirTablaDeCoordenadas {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /** @throws RecursoNoEncontrado si la parcela no existe o el operador no la ve. */
  async ejecutar(
    operador: Operador,
    { parcelaId, filas }: { parcelaId: string; filas: Punto[] },
  ): Promise<{ lecturas: LecturaDeSistema[] }> {
    const punto = await puntoDeLaParcela(this.dependencias, operador, parcelaId);
    return { lecturas: leerTabla(filas, punto) };
  }
}
