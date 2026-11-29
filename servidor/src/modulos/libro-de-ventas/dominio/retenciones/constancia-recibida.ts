import {
  ConstanciaInvalida,
  ConstanciaNoCuadra,
  RetencionesDeLaConstanciaInvalidas,
} from './errores-de-retenciones.js';
import { esDeFacturaEspecial, type ImpuestoRetenido } from './reglas-de-retencion.js';
import type { RetencionRecibida } from './retencion-recibida.js';

/** El papel que el cliente le entrega a la empresa por lo que le retuvo (o la propia factura especial). */
export interface ConstanciaRecibida {
  id: string;
  empresaId: string;
  clienteId: string;
  impuesto: ImpuestoRetenido;
  numero: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** En centavos: la suma de las retenciones que ampara. */
  total: number;
  archivoId: string | null;
  /** La factura especial es a la vez la venta y la constancia. */
  esElDocumento: boolean;
  estado: 'vigente' | 'anulada';
}

export interface DatosDeConstancia {
  clienteId: string;
  impuesto: ImpuestoRetenido;
  numero: string;
  fecha: string;
  total: number;
}

const MAXIMO_DEL_NUMERO = 40;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function exigirDatosValidos(datos: DatosDeConstancia, hoy: string): string {
  const numero = datos.numero.trim();
  if (numero.length < 1 || numero.length > MAXIMO_DEL_NUMERO) {
    throw new ConstanciaInvalida('El número de la constancia va de 1 a 40 caracteres.');
  }
  if (!FECHA.test(datos.fecha) || Number.isNaN(Date.parse(datos.fecha))) {
    throw new ConstanciaInvalida('La fecha de la constancia no es válida.');
  }
  if (datos.fecha > hoy) throw new ConstanciaInvalida('La fecha de la constancia no puede ser futura.');
  if (!Number.isSafeInteger(datos.total) || datos.total <= 0) {
    throw new ConstanciaInvalida('El total de la constancia debe ser mayor que cero.');
  }
  return numero;
}

/** Por qué una retención no puede amparar esta constancia, o `null` si puede. */
function razonDeRechazo(retencion: RetencionRecibida, datos: DatosDeConstancia): string | null {
  if (retencion.estado !== 'vigente') return 'está anulada';
  if (retencion.constanciaId !== null) return 'ya tiene constancia';
  if (esDeFacturaEspecial(retencion.regla)) return 'es de una factura especial (su constancia es el propio documento)';
  if (retencion.clienteId !== datos.clienteId) return 'es de otro cliente';
  if (retencion.impuesto !== datos.impuesto) return 'es de otro impuesto';
  return null;
}

/** Cada retención debe poder ampararse y su suma dar el total. */
function exigirRetencionesValidas(datos: DatosDeConstancia, retenciones: readonly RetencionRecibida[]): void {
  if (retenciones.length === 0) {
    throw new RetencionesDeLaConstanciaInvalidas('Escoja las retenciones que ampara la constancia.');
  }
  for (const retencion of retenciones) {
    const razon = razonDeRechazo(retencion, datos);
    if (razon) {
      throw new RetencionesDeLaConstanciaInvalidas(`Una retención no puede ampararse: ${razon}.`, {
        retencionId: retencion.id,
      });
    }
  }
  const suma = retenciones.reduce((acumulado, retencion) => acumulado + retencion.monto, 0);
  if (suma !== datos.total) throw new ConstanciaNoCuadra(suma, datos.total);
}

/**
 * Arma la constancia que ampara unas retenciones: todas del mismo cliente e impuesto, vigentes y sin constancia, y su
 * suma debe dar el total de la constancia.
 * @throws ConstanciaInvalida, RetencionesDeLaConstanciaInvalidas, ConstanciaNoCuadra.
 */
export function crearConstancia(
  datos: DatosDeConstancia & { empresaId: string },
  contexto: { retenciones: readonly RetencionRecibida[]; hoy: string },
): ConstanciaRecibida {
  const numero = exigirDatosValidos(datos, contexto.hoy);
  exigirRetencionesValidas(datos, contexto.retenciones);
  return {
    id: crypto.randomUUID(),
    empresaId: datos.empresaId,
    clienteId: datos.clienteId,
    impuesto: datos.impuesto,
    numero,
    fecha: datos.fecha,
    total: datos.total,
    archivoId: null,
    esElDocumento: false,
    estado: 'vigente',
  };
}

/** La constancia de una factura especial: el propio documento, con su número y su fecha. */
export function constanciaDeLaFacturaEspecial(datos: {
  empresaId: string;
  clienteId: string;
  impuesto: ImpuestoRetenido;
  numero: string;
  fecha: string;
  total: number;
}): ConstanciaRecibida {
  return { id: crypto.randomUUID(), ...datos, archivoId: null, esElDocumento: true, estado: 'vigente' };
}
