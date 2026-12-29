import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { revisarFigura } from '../../../dominio/dibujo/figura-leida.js';
import { textoPlano } from '../../../dominio/dibujo/texto-plano.js';
import { exigirTopesDeArchivo } from '../../../dominio/dibujo/topes-de-archivo.js';
import type { KmlLeidoDto } from '../../dto/figura-leida.dto.js';
import type { LectorDeKml } from '../../puertos/lector-de-kml.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { puntoDeLaParcela } from './punto-de-la-parcela.js';

export interface ArchivoDeKml {
  parcelaId: string;
  nombre: string;
  contenido: Buffer;
}

/** Primer paso de un archivo: muestra lo que trae. No guarda nada. */
export class LeerArchivoDeKml {
  constructor(
    private readonly dependencias: DependenciasDeParcelas,
    private readonly lector: LectorDeKml,
  ) {}

  /** @throws RecursoNoEncontrado, o un error del archivo o de sus topes. */
  async ejecutar(operador: Operador, { parcelaId, nombre, contenido }: ArchivoDeKml): Promise<KmlLeidoDto> {
    const punto = await puntoDeLaParcela(this.dependencias, operador, parcelaId);
    const figuras = this.lector.leer(contenido);
    exigirTopesDeArchivo(figuras);
    return {
      nombreDeArchivo: textoPlano(nombre, 150) ?? 'terreno.kml',
      huellaDeArchivo: createHash('sha256').update(contenido).digest('hex'),
      figuras: figuras.map((figura) => revisarFigura(figura, punto)),
    };
  }
}
