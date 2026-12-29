/** Lo que comparten las pruebas de ligar y dar de baja lo que llegó antes de la factura (ME-LLEGO, B3). */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { EntornoApi } from './entorno-api.js';
import { HOY, nitValido, registrarProveedor } from './escenario-de-documentos.js';
import { crearArticulo, kardexDe, salida } from './escenario-de-kardex.js';
import { anotar, RUTA_POR_FACTURAR } from './escenario-de-por-facturar.js';
import {
  lineaDeInventario,
  prepararRecepciones,
  registrarDocumento,
  type EscenarioDeRecepciones,
} from './escenario-de-recepciones.js';

export const RUTA_LIGAS = `${RUTA_POR_FACTURAR}/ligas`;

/** Nombres que no se parecen entre sí: Terceros pide confirmar los parecidos. */
const PROVEEDORES = [
  'Agroquímicos Zapata',
  'La Cosecha Feliz',
  'El Surco Verde',
  'Bodega Quetzal',
  'Ferretería Ixchel',
];
const APELLIDOS = ['del Norte', 'y Hermanos'];

/** Cómo se escribe cada documento que no es la factura de siempre. */
export const RECIBO = { tipo: 'recibo', serie: null, autorizacionFel: null };
export const FUERA_DEL_LIBRO = { motivoFueraDelLibro: 'sin_fel', datosFiscalesDelProveedor: null };
export const CON_IVA = {
  confirmarCambioDeRegimen: true,
  datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
};
export const PEQUENO = {
  tipo: 'factura_pequeno_contribuyente',
  confirmarCambioDeRegimen: true,
  datosFiscalesDelProveedor: {
    regimenIva: 'pequeno_contribuyente',
    regimenIsr: 'utilidades',
    esAgenteDeRetencionIva: false,
  },
};

export class EscenarioDeLigas {
  private consecutivo = 0;
  private readonly nits = new Map<string, string>();

  private constructor(readonly base: EscenarioDeRecepciones) {}

  /** Con Cuentas por pagar, que es quien recibe la deuda del documento. */
  static async preparar(entorno: EntornoApi, usuario: string, otrosModulos: string[] = []) {
    const modulos = ['bancos', 'cuentas-por-pagar', ...otrosModulos];
    return new EscenarioDeLigas(await prepararRecepciones(entorno, usuario, modulos));
  }

  get propietario() {
    return this.base.cuenta.propietario;
  }

  /** Un proveedor nuevo del régimen general, para que cada caso no vea las entradas ni facturas de otro. */
  async proveedor(regimenIva = 'general', extra: Record<string, unknown> = {}): Promise<EscenarioDeRecepciones> {
    const i = this.consecutivo++;
    const nombre = `${PROVEEDORES[i % PROVEEDORES.length]} ${APELLIDOS[Math.floor(i / PROVEEDORES.length)] ?? i}`;
    const datos = await registrarProveedor(this.base.cuenta, nombre, {
      confirmarDuplicado: true,
      nit: nitValido(`88000${i}`),
      // Al pequeño contribuyente no se le anota régimen de ISR.
      secciones: {
        'libro-de-compras': regimenIva === 'general' ? { regimenIva, regimenIsr: 'utilidades' } : { regimenIva },
      },
      ...extra,
    });
    this.nits.set(datos.proveedorId, nitValido(`88000${i}`));
    return { ...this.base, ...datos };
  }

  nitDe(e: EscenarioDeRecepciones) {
    return this.nits.get(e.proveedorId)!;
  }

  articulo() {
    return crearArticulo(this.propietario, this.base.referencias);
  }

  async saldo(articuloId: string) {
    return (await kardexDe(this.propietario, articuloId)).renglones.at(-1);
  }

  async detalle(entradaId: string) {
    return (await this.propietario.get(`${RUTA_POR_FACTURAR}/${entradaId}`)).cuerpo;
  }

  /** Un proveedor, un artículo y una entrada de 40 unidades a Q11,200.00 con IVA (Q10,000.00 de costo). */
  async entrada(monto = '11200.00', cantidad = '40', regimenIva = 'general') {
    const e = await this.proveedor(regimenIva);
    const articuloId = await this.articulo();
    const entrada = await anotar(e, [{ articuloId, cantidad, monto }]);
    return { e, articuloId, entrada, movimientoId: entrada.porFacturar[0].movimientoId as string };
  }

  /** La factura en el libro, con una línea de inventario por cada total. */
  factura(e: EscenarioDeRecepciones, totales: string[], cambios: Record<string, unknown> = {}) {
    const lineas = totales.map((total) => lineaDeInventario(e, total));
    return registrarDocumento(e, { nitEmisor: this.nits.get(e.proveedorId), lineas, ...cambios });
  }

  ligar(cuerpo: unknown, ensayo = false) {
    return this.propietario.post(`${RUTA_LIGAS}?ensayo=${ensayo}`, cuerpo);
  }
}

/** La liga de una línea a un movimiento de entrada. */
export const cuerpoDeLiga = (
  documentoDeCompraId: string,
  lineaId: string,
  datos: { movimientoId: string; cantidad: string; motivo?: string },
) => ({
  claveDeIdempotencia: randomUUID(),
  documentoDeCompraId,
  motivoDeLaDiferencia: datos.motivo ?? null,
  lineas: [{ lineaId, cantidadFacturada: datos.cantidad, entradas: [{ movimientoId: datos.movimientoId }] }],
});

export async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

export async function mal(peticion: Promise<{ estado: number; cuerpo: any }>, codigo: string) {
  const { cuerpo } = await peticion;
  expect(cuerpo?.error?.codigo, JSON.stringify(cuerpo)).toBe(codigo);
  return cuerpo.error.mensaje as string;
}

/** Una salida a gasto, de hoy, de lo que ya está en la bodega. */
export async function sacar(
  l: EscenarioDeLigas,
  e: EscenarioDeRecepciones,
  renglon: { articuloId: string; cantidad: string },
): Promise<void> {
  await bien(salida(l.propietario, l.base, { bodegaId: e.bodegaId, fecha: HOY, renglones: [renglon] }));
}

/** Llegan 40, salen 30 y se liga el documento completo; `antes` es el valor que quedaba antes de ligar. */
export async function ligarConTreintaSalidos(
  l: EscenarioDeLigas,
  regimen: string,
  documentoEscrito: { total: string; cambios?: Record<string, unknown> },
) {
  const llegada = await l.entrada('11200.00', '40', regimen);
  await sacar(l, llegada.e, { articuloId: llegada.articuloId, cantidad: '30' });
  const antes = (await l.saldo(llegada.articuloId)).saldoValor as string;
  const documento = await l.factura(llegada.e, [documentoEscrito.total], documentoEscrito.cambios);
  const datos = { movimientoId: llegada.movimientoId, cantidad: '40', motivo: 'Así vino' };
  const liga = await bien(l.ligar(cuerpoDeLiga(documento.documentoId, documento.lineaIds[0]!, datos)));
  return { ...llegada, documento, liga, antes };
}
