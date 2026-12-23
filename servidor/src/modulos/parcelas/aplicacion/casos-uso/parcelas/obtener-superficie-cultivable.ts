import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CODIGO_DE_DIVISIONES_DE_MAS } from '../../../dominio/aviso-de-divisiones.js';
import { centesimasATexto } from '../../../dominio/superficie.js';
import { superficieDeLaFinca, type DependenciasDeSuperficie } from '../../superficie-cultivable-de-la-finca.js';

export interface SuperficieCultivableDto {
  superficieM2: string;
  avisos: Array<{ codigo: typeof CODIGO_DE_DIVISIONES_DE_MAS; mensaje: string }>;
}

/**
 * La superficie cultivable de una finca para los módulos de rubro. Corre dentro de la transacción de quien pregunta
 * (mediador), así que no abre otra.
 */
export class ObtenerSuperficieCultivable {
  constructor(private readonly dependencias: DependenciasDeSuperficie) {}

  async ejecutar(operador: Operador, datos: { localidadId: string; fecha: string }): Promise<SuperficieCultivableDto> {
    const { centesimas, avisos } = await superficieDeLaFinca(this.dependencias, operador, datos);
    return {
      superficieM2: centesimasATexto(centesimas),
      avisos: avisos.map(({ mensaje }) => ({ codigo: CODIGO_DE_DIVISIONES_DE_MAS, mensaje })),
    };
  }
}
