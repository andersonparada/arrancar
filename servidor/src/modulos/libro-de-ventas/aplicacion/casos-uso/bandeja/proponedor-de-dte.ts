import type { DteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import type { ClaseFiscal } from '../../../dominio/calculo-de-lineas.js';
import { elTipoDeDteNoLlevaIva } from '../../../dominio/regimen-de-la-empresa.js';
import type { TipoDeDocumento, TipoDte } from '../../../dominio/tipos-de-documento.js';
import type { PropuestaDeDteDto } from '../../dto/dte-emitido.dto.js';
import type { ConceptoProponible, ConsultasDeLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';

/**
 * Con IVA, gravada; sin él, exenta (el Excel de la SAT no dice más), salvo en las familias que nunca llevan IVA
 * (pequeño contribuyente, primario y pecuario…), donde la venta es gravada como en el formulario manual.
 */
export const claseFiscalDelDte = (
  dte: { tipoDte: TipoDte; iva: string },
  tipoDeLaFactura: TipoDeDocumento | null = null,
): ClaseFiscal => (Number(dte.iva) > 0 || elTipoDeDteNoLlevaIva(dte.tipoDte, tipoDeLaFactura) ? 'gravada' : 'exenta');

/**
 * Calcula lo que se usaría para una fila si el usuario no completa nada: el cliente del NIT del receptor (el consumidor
 * final no lleva cliente), el concepto del último documento de ese cliente (o el primero activo), la clase fiscal según
 * el IVA y la localidad del establecimiento. Es una propuesta: no se guarda hasta que el usuario la acepta.
 */
export class ProponedorDeDte {
  constructor(private readonly consultas: ConsultasDeLaBandeja) {}

  async proponer(dte: DteEmitido): Promise<PropuestaDeDteDto> {
    const datos = dte.instantanea();
    const clienteId = datos.clienteId ?? (await this.clienteDelNit(datos.nitReceptor, datos.tipoDeIdentificacion));
    const concepto = await this.concepto(clienteId);
    return {
      clienteId,
      conceptoDeIngresoId: concepto?.id ?? null,
      tipoDeLinea: concepto?.tipo ?? null,
      claseFiscal: claseFiscalDelDte(datos, await this.tipoDeLaFactura(datos.documentoAfectadoId)),
      localidadId:
        datos.codigoDeEstablecimiento === null
          ? null
          : await this.consultas.localidadPorEstablecimiento(datos.codigoDeEstablecimiento),
    };
  }

  private async tipoDeLaFactura(documentoAfectadoId: string | null): Promise<TipoDeDocumento | null> {
    return documentoAfectadoId ? this.consultas.tipoDelDocumento(documentoAfectadoId) : null;
  }

  private async clienteDelNit(nit: string, tipo: string): Promise<string | null> {
    if (tipo === 'cf') return null;
    const cliente = (await this.consultas.clientesPorNit([nit])).get(nit);
    return cliente?.activo ? cliente.id : null;
  }

  private async concepto(clienteId: string | null): Promise<ConceptoProponible | null> {
    const ultimo = clienteId ? await this.consultas.ultimoConceptoDelCliente(clienteId) : null;
    return ultimo ?? (await this.consultas.primerConceptoActivo());
  }
}
