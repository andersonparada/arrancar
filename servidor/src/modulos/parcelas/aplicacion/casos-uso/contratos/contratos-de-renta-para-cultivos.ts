import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import { contratoVigenteEn } from '../../../dominio/vigencia-de-contrato.js';
import type { ContratoDto } from '../../dto/contrato.dto.js';
import type { ConsultasContratos } from '../../puertos/contratos.js';

type Dependencias = { consultasDeContratos: Pick<ConsultasContratos, 'obtener' | 'listar'> };

function aContratoDeRenta(contrato: ContratoDto): ContratoDeRenta {
  return {
    contratoId: contrato.id,
    numero: contrato.numero,
    localidadId: contrato.localidadId,
    lado: contrato.lado,
    clase: contrato.clase,
    estado: contrato.estado,
    formaDeRenta: contrato.formaDeRenta,
    periodicidad: contrato.periodicidad,
    producto: contrato.producto,
    unidadDeEspecie: contrato.unidadDeEspecie,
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

function esEnEspecieVigenteEn(contrato: ContratoDto, fecha: string): boolean {
  return (
    contrato.clase !== 'aparceria' &&
    (contrato.formaDeRenta === 'especie_cantidad' || contrato.formaDeRenta === 'especie_porcentaje') &&
    contratoVigenteEn(contrato, fecha)
  );
}

/** Los contratos recibidos con renta en especie vigentes en una fecha sobre alguna de las parcelas, sin repetir. */
export class ContratosEnEspecieDeParcelas {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(datos: { parcelaIds: string[]; fecha: string }): Promise<ContratoDeRenta[]> {
    const porId = new Map<string, ContratoDeRenta>();
    for (const parcelaId of datos.parcelaIds) {
      const contratos = await this.dependencias.consultasDeContratos.listar({
        parcelaId,
        lado: 'recibido',
        estado: 'vigente',
      });
      for (const contrato of contratos.filter((c) => esEnEspecieVigenteEn(c, datos.fecha)))
        porId.set(contrato.id, aContratoDeRenta(contrato));
    }
    return [...porId.values()];
  }
}
