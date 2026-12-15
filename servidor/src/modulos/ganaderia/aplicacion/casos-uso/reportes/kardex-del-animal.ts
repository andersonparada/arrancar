import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Lactancia } from '../../../dominio/lactancia.js';
import type { AplicacionDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { FichaDeBajaDto } from '../../dto/baja.dto.js';
import type { CompraDto, LineaDeCompraDto } from '../../dto/compra.dto.js';
import type { DocumentoDeRespaldoDto } from '../../dto/documento-de-respaldo.dto.js';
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

/** La compra que dio de alta al animal, con sus líneas del libro y sus documentos de respaldo. */
export interface CompraDelKardex {
  compra: CompraDto;
  lineas: LineaDeCompraDto[];
  documentos: DocumentoDeRespaldoDto[];
}

/** Las secciones del kárdex que piden el `.ver` de su propio recurso (los documentos heredan el permiso de su dueño). */
export type SeccionDelKardex = 'pesajes' | 'sanidad' | 'reproduccion' | 'bajas' | 'compra';

export interface KardexDelAnimalDto {
  /** Identificaciones, fierros, ubicaciones, categorías y propiedades del animal, con sus fechas. */
  ficha: FichaDeAnimalDto;
  /** La compra del alta, con sus documentos; nula si no entró por una compra o falta `ganaderia.compras.ver`. */
  compra: CompraDelKardex | null;
  pesajes: PesajeDto[];
  sanidad: AplicacionDto[];
  reproduccion: ReproduccionDelKardex;
  /** Sus bajas (la vigente y las anuladas), con documentos y, si tiene `ganaderia.ventas.ver`, el precio de la venta. */
  bajas: FichaDeBajaDto[];
  /** Las secciones que quedaron vacías porque el operador no tiene el permiso de ver ese recurso. */
  seccionesSinPermiso: SeccionDelKardex[];
}

const PERMISO_DE: Record<SeccionDelKardex, string> = {
  pesajes: 'ganaderia.pesajes.ver',
  sanidad: 'ganaderia.sanidad.ver',
  reproduccion: 'ganaderia.reproduccion.ver',
  bajas: 'ganaderia.bajas.ver',
  compra: 'ganaderia.compras.ver',
};

const SIN_REPRODUCCION: ReproduccionDelKardex = { servicios: [], diagnosticos: [], partos: [], lactancias: [] };

/**
 * Reporte «Kárdex del animal» (§13): todo lo que le pasó al animal, de su alta a su baja, con sus documentos. Cada sección
 * se arma solo si el operador tiene el `.ver` de su recurso (§11.1: los documentos heredan el permiso del dueño); si no, sale
 * vacía y se dice en `seccionesSinPermiso`.
 */
export class KardexDelAnimalReporte implements ReporteDeGanaderia<FiltroDeKardex, KardexDelAnimalDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * @throws AccesoDenegado si no tiene `ganaderia.animales.ver` (el kárdex es la ficha entera del animal).
   * @throws RecursoNoEncontrado si el animal no existe o es de una finca que el operador no ve.
   */
  ejecutar(operador: Operador, { animalId }: FiltroDeKardex): Promise<KardexDelAnimalDto> {
    const { unidadDeTrabajo, animales, permisos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await permisos.tiene(operador, 'ganaderia.animales.ver'))) throw new AccesoDenegado();
      const ficha = await animales.ficha(animalId);
      const puede = await this.secciones(operador);
      return {
        ficha,
        compra: puede.compra ? await this.compra(animalId) : null,
        pesajes: puede.pesajes ? await this.dependencias.pesajes.delAnimal(animalId) : [],
        sanidad: puede.sanidad ? await this.dependencias.aplicaciones.delAnimal(animalId) : [],
        reproduccion:
          puede.reproduccion && ficha.sexo === 'hembra' ? await this.reproduccion(animalId) : SIN_REPRODUCCION,
        bajas: puede.bajas ? await this.bajas(operador, animalId) : [],
        seccionesSinPermiso: (Object.keys(puede) as SeccionDelKardex[]).filter((seccion) => !puede[seccion]),
      };
    });
  }

  private async secciones(operador: Operador): Promise<Record<SeccionDelKardex, boolean>> {
    const { permisos } = this.dependencias;
    const puede = {} as Record<SeccionDelKardex, boolean>;
    for (const seccion of Object.keys(PERMISO_DE) as SeccionDelKardex[])
      puede[seccion] = await permisos.tiene(operador, PERMISO_DE[seccion]);
    return puede;
  }

  /** La compra del alta; nula si el animal no entró por una compra o la compra es de una finca que el operador no ve. */
  private async compra(animalId: string): Promise<CompraDelKardex | null> {
    const { compras, documentos } = this.dependencias;
    const compraId = await compras.compraDelAnimal(animalId);
    if (compraId === null) return null;
    try {
      const { animales: _animales, lineas, ...compra } = await compras.ficha(compraId);
      return { compra, lineas, documentos: await documentos.delDueno({ tipo: 'compra', id: compraId }) };
    } catch (error) {
      if (error instanceof RecursoNoEncontrado) return null;
      throw error;
    }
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
