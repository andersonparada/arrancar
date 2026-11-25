import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeInscripcion, type UmbralesDeInscripcion } from '../../../dominio/aviso-de-inscripcion.js';
import type { ClaseDeContrato, LadoDeContrato } from '../../../dominio/datos-de-contrato.js';
import { contratoVigenteEn, venceProntoEn } from '../../../dominio/vigencia-de-contrato.js';
import type { ContratoDto } from '../../dto/contrato.dto.js';
import type { FilaDeContratoDeReporteDto, ReporteDeContratosDto } from '../../dto/reportes.dto.js';
import { fechaOHoy, type DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeContratosDeReporte {
  /** Por omisión, hoy. */
  fecha?: string;
  lado?: LadoDeContrato;
  clase?: ClaseDeContrato;
  localidadId?: string;
}

/** La renta pactada tal como el contrato la guarda. */
function rentaDe(contrato: ContratoDto) {
  return {
    formaDeRenta: contrato.formaDeRenta,
    periodicidad: contrato.periodicidad,
    montoPorPeriodo: contrato.montoPorPeriodo,
    moneda: contrato.moneda,
    cantidadPorPeriodo: contrato.cantidadPorPeriodo,
    unidadDeEspecie: contrato.unidadDeEspecie,
    porcentajeDeCosecha: contrato.porcentajeDeCosecha,
    producto: contrato.producto,
  };
}

function filaDe(
  contrato: ContratoDto,
  contexto: { fecha: string; umbrales: UmbralesDeInscripcion; superficies: Map<string, string> },
): FilaDeContratoDeReporteDto {
  const aviso = contrato.estado === 'vigente' ? avisoDeInscripcion(contrato, contexto.umbrales) : null;
  return {
    ...rentaDe(contrato),
    contratoId: contrato.id,
    numero: contrato.numero,
    anio: contrato.anioDeNumero,
    localidadNombre: contrato.localidadNombre,
    clase: contrato.clase,
    lado: contrato.lado,
    contraparte: contrato.contraparte,
    parcelas: contrato.parcelas.map(({ codigo }) => codigo).join('; '),
    superficieM2: contexto.superficies.get(contrato.id) ?? '0.00',
    fechaDeInicio: contrato.fechaDeInicio,
    fechaDeFin: contrato.fechaDeFin,
    inscrito: contrato.inscrito,
    debeInscribirse: aviso?.debeInscribirse ?? false,
    vencePronto: venceProntoEn(contrato, contexto.fecha),
    iusiACargoDe: contrato.iusiACargoDe,
  };
}

export class ReporteDeContratos {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * Los contratos de tenencia que rigen en la fecha (lo que el operador ve por empresa y localidad), con sus
   * parcelas, superficie y renta, y marcados los que deben inscribirse y los que vencen en los próximos 90 días.
   */
  ejecutar(operador: Operador, filtro: FiltroDeContratosDeReporte): Promise<ReporteDeContratosDto> {
    const { unidadDeTrabajo, configuracion, consultasDeContratos, lecturasDeTenencia, lecturasDeParcelas } =
      this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fecha = await fechaOHoy(this.dependencias, operador, filtro.fecha);
      const { fecha: _fecha, ...filtros } = filtro;
      const rigen = (await consultasDeContratos.listar(filtros)).filter((c) => contratoVigenteEn(c, fecha));
      const superficies = await lecturasDeTenencia.superficiesDeContratos(rigen.map(({ id }) => id));
      const umbrales = await configuracion.umbralesDeInscripcion(operador);
      return {
        soloLocalidadesAsignadas: await lecturasDeParcelas.alcanceLimitado(),
        fecha,
        filas: rigen.map((contrato) => filaDe(contrato, { fecha, umbrales, superficies })),
      };
    });
  }
}
