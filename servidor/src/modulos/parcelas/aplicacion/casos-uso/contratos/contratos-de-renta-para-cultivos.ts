import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import { contratoRigioEntre, contratoVigenteEn } from '../../../dominio/vigencia-de-contrato.js';
import type { ContratoDto } from '../../dto/contrato.dto.js';
import type { ConsultasContratos } from '../../puertos/contratos.js';

type Dependencias = { consultasDeContratos: Pick<ConsultasContratos, 'obtener' | 'listar'> };

function aContratoDeRenta(contrato: ContratoDto): ContratoDeRenta {
  return {
    contratoId: contrato.id,
    numero: contrato.numero,
    localidadId: contrato.localidadId,
    lado: contrato.lado,
    contraparteTerceroId: contrato.contraparteId,
    clase: contrato.clase,
    contraparte: contrato.contraparte,
    estado: contrato.estado,
    formaDeRenta: contrato.formaDeRenta,
    periodicidad: contrato.periodicidad,
    producto: contrato.producto,
    unidadDeEspecie: contrato.unidadDeEspecie,
    articuloId: contrato.articuloId,
    unidadDeEspecieId: contrato.unidadDeEspecieId,
    cantidadPorPeriodo: contrato.cantidadPorPeriodo,
    porcentajeDeCosecha: contrato.porcentajeDeCosecha,
    fechaDeInicio: contrato.fechaDeInicio,
    fechaDeFin: contrato.fechaDeFin,
    prorrogaAutomatica: contrato.prorrogaAutomatica,
    fechaDeTerminacion: contrato.fechaDeTerminacion,
    parcelaIds: contrato.parcelas.map(({ parcelaId }) => parcelaId),
  };
}

/** Un contrato para que Cultivos devengue su renta en especie; corre en la transacción de quien pregunta (mediador). */
export class ObtenerContratoDeRenta {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  async ejecutar(datos: { contratoId: string }): Promise<ContratoDeRenta> {
    return aContratoDeRenta(await this.dependencias.consultasDeContratos.obtener(datos.contratoId));
  }
}

function esEnEspecie(contrato: ContratoDto): boolean {
  return (
    contrato.clase !== 'aparceria' &&
    (contrato.formaDeRenta === 'especie_cantidad' || contrato.formaDeRenta === 'especie_porcentaje')
  );
}

/**
 * Los contratos recibidos con renta en especie sobre alguna de las parcelas, sin repetir: los vigentes en `fecha` o, con
 * `hasta`, los que rigieron algún día entre `fecha` y `hasta` aunque ya hayan vencido o terminado.
 */
export class ContratosEnEspecieDeParcelas {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(datos: { parcelaIds: string[]; fecha: string; hasta?: string }): Promise<ContratoDeRenta[]> {
    const { fecha, hasta } = datos;
    const filtros = hasta === undefined ? { estado: 'vigente' as const } : {};
    const rige = (contrato: ContratoDto) =>
      hasta === undefined ? contratoVigenteEn(contrato, fecha) : contratoRigioEntre(contrato, { desde: fecha, hasta });
    const porId = new Map<string, ContratoDeRenta>();
    for (const parcelaId of datos.parcelaIds) {
      const contratos = await this.dependencias.consultasDeContratos.listar({
        parcelaId,
        lado: 'recibido',
        ...filtros,
      });
      for (const contrato of contratos.filter((c) => esEnEspecie(c) && rige(c)))
        porId.set(contrato.id, aContratoDeRenta(contrato));
    }
    return [...porId.values()];
  }
}
