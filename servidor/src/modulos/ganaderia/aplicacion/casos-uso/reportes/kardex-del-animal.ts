import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Lactancia } from '../../../dominio/lactancia.js';
import type { AplicacionDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { FichaDeBajaDto } from '../../dto/baja.dto.js';
import type { PesajeDto } from '../../dto/pesaje.dto.js';
import type { DiagnosticoDto, PartoDto, ServicioDto } from '../../dto/reproduccion.dto.js';
import { fichaDeBaja } from '../bajas/fichas-de-bajas.js';
import type { DependenciasDeReportes, ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeKardex {
  animalId: string;
}

/** Lo reproductivo de una hembra (vacío en los machos). */
export interface ReproduccionDelKardex {
  servicios: ServicioDto[];
  diagnosticos: DiagnosticoDto[];
  partos: PartoDto[];
  lactancias: Lactancia[];
}

export interface KardexDelAnimalDto {
  /** Identificaciones, fierros, ubicaciones, categorías y propiedades del animal, con sus fechas. */
  ficha: FichaDeAnimalDto;
  pesajes: PesajeDto[];
  sanidad: AplicacionDto[];
  reproduccion: ReproduccionDelKardex;
  /** Sus bajas (la vigente y las anuladas), con documentos y, si tiene `ganaderia.ventas.ver`, el precio de la venta. */
  bajas: FichaDeBajaDto[];
}

const SIN_REPRODUCCION: ReproduccionDelKardex = { servicios: [], diagnosticos: [], partos: [], lactancias: [] };

/** Reporte «Kárdex del animal» (§13): todo lo que le pasó al animal, de su alta a su baja, con sus documentos. */
export class KardexDelAnimalReporte implements ReporteDeGanaderia<FiltroDeKardex, KardexDelAnimalDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * @throws AccesoDenegado si no tiene `ganaderia.animales.ver` (el kárdex es la ficha entera del animal).
   * @throws RecursoNoEncontrado si el animal no existe o es de una finca que el operador no ve.
   */
  ejecutar(operador: Operador, { animalId }: FiltroDeKardex): Promise<KardexDelAnimalDto> {
    const { unidadDeTrabajo, animales, pesajes, aplicaciones, permisos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await permisos.tiene(operador, 'ganaderia.animales.ver'))) throw new AccesoDenegado();
      const ficha = await animales.ficha(animalId);
      return {
        ficha,
        pesajes: await pesajes.delAnimal(animalId),
        sanidad: await aplicaciones.delAnimal(animalId),
        reproduccion: ficha.sexo === 'hembra' ? await this.reproduccion(animalId) : SIN_REPRODUCCION,
        bajas: await this.bajas(operador, animalId),
      };
    });
  }

  private async reproduccion(hembraId: string): Promise<ReproduccionDelKardex> {
    const { servicios, diagnosticos, partos } = this.dependencias;
    return {
      servicios: await servicios.deLaHembra(hembraId),
      diagnosticos: await diagnosticos.deLaHembra(hembraId),
      partos: await partos.deLaMadre(hembraId),
      lactancias: await partos.lactanciasDeLaHembra(hembraId),
    };
  }

  private async bajas(operador: Operador, animalId: string): Promise<FichaDeBajaDto[]> {
    const { bajas, documentos, ventas, permisos } = this.dependencias;
    const leidas = await bajas.listar({ animalId });
    const fichas: FichaDeBajaDto[] = [];
    for (const { id } of leidas)
      fichas.push(await fichaDeBaja({ consultas: bajas, documentos, ventas, permisos }, operador, id));
    return fichas;
  }
}
