import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { contratoVigenteEn, mesesCompletosEntre } from '../../../dominio/vigencia-de-contrato.js';
import type {
  FilaDeInmuebleDeReporteDto,
  PagadorDelIusiDto,
  ReporteDeInmueblesYValoresDto,
  ValorDeReporteDto,
} from '../../dto/reportes.dto.js';
import type {
  InmuebleParaReporte,
  PagadorDelIusiGuardado,
  ValorGuardadoParaReporte,
} from '../../puertos/lecturas-de-reportes.js';
import { fechaOHoy, type DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeInmueblesYValores {
  /** Por omisión, hoy: los valores y los contratos que rigen ese día. */
  fecha?: string;
  titularidad?: 'propia' | 'copropiedad' | 'de_tercero';
  localidadId?: string;
  /** Los contratos que pagan el IUSI se muestran solo a quien puede ver contratos; sin esto, la lista va vacía. */
  verContratos?: boolean;
}

const NOMBRES_DE_REGISTRO = { general: 'Registro General', segundo: 'Segundo Registro' } as const;

/** «Registro General, finca 123, folio 45, libro 6E»; vacío si el inmueble no está inscrito. */
function matriculaRegistral(inmueble: InmuebleParaReporte): string {
  if (inmueble.situacionRegistral !== 'inscrito' || inmueble.registro === null) return '';
  return [
    NOMBRES_DE_REGISTRO[inmueble.registro],
    `finca ${inmueble.numeroDeFinca}`,
    `folio ${inmueble.folio}`,
    `libro ${inmueble.libro}`,
  ].join(', ');
}

function aValor(valor: ValorGuardadoParaReporte | null, fecha: string): ValorDeReporteDto | null {
  if (valor === null) return null;
  const { categoriaIusi: _categoria, ...resto } = valor;
  return { ...resto, antiguedadEnMeses: mesesCompletosEntre(valor.vigenteDesde, fecha) };
}

function pagadoresDe(inmuebleId: string, pagadores: PagadorDelIusiGuardado[], fecha: string): PagadorDelIusiDto[] {
  return pagadores
    .filter((pagador) => pagador.inmuebleId === inmuebleId && contratoVigenteEn(pagador, fecha))
    .map(({ contratoNumero, contratoAnio, clase, lado, contraparte, iusiACargoDe }) => ({
      contratoNumero,
      contratoAnio,
      clase,
      lado,
      contraparte,
      iusiACargoDe,
    }));
}

export class ReporteDeInmueblesYValores {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * Los inmuebles activos con el valor vigente de cada fuente (matrícula fiscal y catastro municipal) y la antigüedad
   * de su avalúo, la categoría del IUSI del valor de matrícula y quién paga el IUSI según los contratos que rigen.
   */
  ejecutar(operador: Operador, filtro: FiltroDeInmueblesYValores): Promise<ReporteDeInmueblesYValoresDto> {
    const { unidadDeTrabajo, lecturasDeTenencia, lecturasDeParcelas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fecha = await fechaOHoy(this.dependencias, operador, filtro.fecha);
      const inmuebles = await lecturasDeTenencia.inmueblesConValores({
        fecha,
        titularidad: filtro.titularidad,
        localidadId: filtro.localidadId,
      });
      const pagadores = filtro.verContratos ? await lecturasDeTenencia.pagadoresDelIusi() : [];
      return {
        soloLocalidadesAsignadas: await lecturasDeParcelas.alcanceLimitado(),
        fecha,
        filas: inmuebles.map((inmueble) => filaDe(inmueble, pagadores, fecha)),
      };
    });
  }
}

function filaDe(
  inmueble: InmuebleParaReporte,
  pagadores: PagadorDelIusiGuardado[],
  fecha: string,
): FilaDeInmuebleDeReporteDto {
  return {
    inmuebleId: inmueble.inmuebleId,
    nombre: inmueble.nombre,
    situacionRegistral: inmueble.situacionRegistral,
    matricula: matriculaRegistral(inmueble),
    titularidad: inmueble.titularidad,
    matriculaFiscal: inmueble.matriculaFiscal,
    codigoCatastral: inmueble.codigoCatastral,
    localidadNombre: inmueble.localidadNombre,
    valorDeMatriculaFiscal: aValor(inmueble.matricula, fecha),
    valorDeCatastroMunicipal: aValor(inmueble.catastro, fecha),
    categoriaIusi: inmueble.matricula?.categoriaIusi ?? null,
    pagadoresDelIusi: pagadoresDe(inmueble.inmuebleId, pagadores, fecha),
  };
}
