import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  corteDe,
  estanEncendidos,
  type DependenciasDeIntereses,
} from '../../apoyo/intereses/dependencias-de-intereses.js';
import { interesDeLosCargos, type InteresDelCargo } from '../../apoyo/intereses/interes-de-los-cargos.js';
import { dtoDeDocumento, dtoDeInteres, type InteresesDelClienteDto } from '../../dto/intereses.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export interface ConsultaDeIntereses {
  clienteId?: string | undefined;
  hasta?: string | undefined;
}

const pendienteDe = (intereses: InteresDelCargo[]): string =>
  deCentavos(intereses.reduce((suma, i) => suma + i.pendienteCentavos, 0));

async function armar(dependencias: DependenciasDeIntereses, operador: Operador, consulta: ConsultaDeIntereses) {
  const { reloj, activaciones, regimen } = dependencias;
  const hasta = await corteDe(reloj, operador, consulta.hasta);
  const encendido = await estanEncendidos(activaciones);
  const intereses = encendido
    ? await interesDeLosCargos(dependencias, {
        ...(consulta.clienteId ? { clienteId: consulta.clienteId } : {}),
        hasta,
        soloHastaElCorte: true,
      })
    : [];
  const fiscal = { ...(await regimen.de(operador.empresaId, hasta)), fecha: hasta };
  const cargos = intereses.map((interes) => dtoDeInteres(interes, fiscal));
  const documentosDeInteres = [...new Set(intereses.flatMap((i) => i.documentosDeInteres))];
  return { encendido, hasta, cargos, pendiente: pendienteDe(intereses), documentosDeInteres };
}

/** El interés estimado de un cliente a una fecha y los documentos con que se puede cobrar. No guarda nada. */
export class CalcularInteresesDelCliente extends CasoDeUsoConFuncion<
  ConsultaDeIntereses & { clienteId: string },
  InteresesDelClienteDto
> {
  readonly requisito = exento('Solo calcula; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, consulta: ConsultaDeIntereses & { clienteId: string }) {
    const estado = await armar(this.dependencias, operador, consulta);
    const documentos = estado.encendido
      ? await this.dependencias.intereses.documentosParaLigar(consulta.clienteId)
      : [];
    return { ...estado, documentos: documentos.map(dtoDeDocumento) };
  }
}

export type InteresesCorridosDto = Omit<InteresesDelClienteDto, 'documentos'>;

/** Los intereses corridos y sin documentar de todos los clientes a una fecha: el contador decide su ajuste. */
export class ReporteDeInteresesCorridos extends CasoDeUsoConFuncion<
  { hasta?: string | undefined },
  InteresesCorridosDto
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, consulta: { hasta?: string | undefined }): Promise<InteresesCorridosDto> {
    const estado = await armar(this.dependencias, operador, consulta);
    return { ...estado, cargos: estado.cargos.filter((c) => c.pendiente !== '0.00') };
  }
}
