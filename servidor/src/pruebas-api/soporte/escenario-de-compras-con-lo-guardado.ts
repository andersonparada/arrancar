/**
 * LC-DP-9: una empresa que vende de contado sin caja, anota en el Libro de compras cómo pagó y lleva contabilidad. Reloj
 * de mentira: enero de 2027 se recorre en orden.
 */
import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './contabilidad-de-ventas.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import {
  configurarEmpresa,
  documentoDePrueba,
  registrarProveedor,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './escenario-de-documentos.js';
import { guardadoAl, prepararGuardado, viajarA, type EscenarioDeGuardado } from './escenario-de-dinero-guardado.js';
import { enlazarRol } from './escenario-de-hechos-api.js';
import { cobrarDeContado } from './escenario-de-pago-con-lo-guardado.js';

export const PAGOS = '/api/libro-de-compras/pagos';
export const EFECTIVO = { forma: 'efectivo' };
export const PAGADA = { situacion: 'pagada', ...EFECTIVO };
type Rol = 'valores_por_depositar' | 'salidas_por_clasificar' | 'proveedores';

export interface Compra {
  total?: string;
  fecha?: string;
  pago?: Record<string, unknown> | null;
  cambios?: Record<string, unknown>;
}

export interface Movimiento {
  fecha: string;
  efectivo: string;
  estado: string;
  anulacion: string | null;
}

export async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

export async function conceptoDeGasto(cliente: ClienteApi): Promise<string> {
  const concepto = await cliente.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Insumos', tipoPorOmision: 'bien', esProductoAgropecuario: false },
    ...{ esActivoFijo: false, activo: true },
  });
  expect(concepto.estado).toBe(201);
  return concepto.cuerpo.id as string;
}

export const salidaDe = async (pagoId: string) =>
  (
    await comoPropietario<Movimiento>(
      `select fecha::text, efectivo::text, estado, fecha_de_anulacion::text as anulacion
         from cuentas_por_cobrar.salidas_de_valores where pago_de_compra_id = $1`,
      [pagoId],
    )
  )[0];

export const entradaDe = (documentoId: string) =>
  comoPropietario<Movimiento & { pago: string }>(
    `select en.fecha::text, en.efectivo::text, en.estado, en.pago_de_compra_id as pago,
            en.fecha_de_anulacion::text as anulacion
       from cuentas_por_cobrar.entradas_de_valores en
       join libro_de_compras.pagos_de_documentos p on p.id = en.pago_de_compra_id where p.documento_id = $1`,
    [documentoId],
  );

export const documentosGuardados = async () =>
  (await comoPropietario<{ n: number }>('select count(*)::int as n from libro_de_compras.documentos', []))[0]!.n;

export class ComprasConLoGuardado {
  hoy = '2027-01-02';
  g!: EscenarioDeGuardado;
  e!: EscenarioDeDocumentos;
  cuentas!: Record<Rol, string>;

  constructor(private readonly entorno: EntornoApi) {}

  /** Deja la empresa lista al 10 de enero con Q10,000.00 guardados. */
  async preparar(nombre: string): Promise<void> {
    this.g = await prepararGuardado(this.entorno, {
      nombre,
      modulos: ['terceros', 'libro-de-compras', 'cuentas-por-cobrar', 'bancos', 'contabilidad'],
      desde: this.hoy,
    });
    await configurarEmpresa(this.g.cuenta);
    const conceptoId = await conceptoDeGasto(this.g.dueno);
    const proveedor = await registrarProveedor(this.g.cuenta, 'Agroservicio');
    this.e = { cuenta: this.g.cuenta, ...proveedor, conceptoId, combustibleId: conceptoId };
    await this.contabilizar();
    await this.encenderComprasPagadas(this.g.cuenta.empresaId);
    await this.irA('2027-01-10');
    await cobrarDeContado(this.g, 10_000);
  }

  private async contabilizar(): Promise<void> {
    this.cuentas = await iniciarContabilidadDeVentas<Rol>(this.g.cuenta, [
      ['valores_por_depositar', null],
      ['salidas_por_clasificar', null],
      ['proveedores', null],
    ]);
    const enlaces = [
      { codigo: '1.8', rol: 'iva_credito_fiscal', llave: null },
      { codigo: '1.9', rol: 'gasto_por_concepto', llave: this.e.conceptoId },
    ];
    for (const { codigo, rol, llave } of enlaces) {
      const cuenta = await this.g.dueno.post('/api/contabilidad/cuentas', {
        ...{ codigo, nombre: rol, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
        ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
      });
      await enlazarRol(this.e, { rol, llave, cuentaId: cuenta.cuerpo.id });
    }
  }

  async encenderComprasPagadas(empresaId: string): Promise<void> {
    await this.entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
    const encendida = await this.entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
      ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
    });
    expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBe(204);
  }

  async irA(fecha: string): Promise<void> {
    await viajarA(fecha, [this.g.dueno, this.entorno.soporte]);
    this.hoy = fecha;
  }

  compra = ({ total = '1120.00', fecha = this.hoy, pago = PAGADA, cambios = {} }: Compra = {}) =>
    documentoDePrueba(this.e, {
      ...{ destino: 'libro-de-compras', fechaEmision: fecha, fechaRecepcion: fecha },
      ...{ lineas: [{ conceptoId: this.e.conceptoId, total }], pago: pago ?? undefined, ...cambios },
    });

  enviar = (datos: Compra = {}, quien: ClienteApi = this.g.dueno) => quien.post(RUTA_DOCUMENTOS, this.compra(datos));

  registrar = async (datos: Compra = {}) => {
    const cuerpo = await bien(this.enviar(datos));
    const id = cuerpo.documento.id as string;
    const pagos = (await bien(this.g.dueno.get(`${RUTA_DOCUMENTOS}/${id}/pagos`))).pagos;
    const avisos = cuerpo.avisos as string[];
    return {
      id,
      pagoId: pagos[0]?.id as string,
      avisos,
      avisosSinElDelConteo: cuerpo.avisosSinElDelConteo as string[],
    };
  };

  nota = (facturaId: string, total: string, dinero: Record<string, unknown>) => {
    const cambios = { tipo: 'nota_de_credito', documentoAfectadoId: facturaId, dinero };
    return this.g.dueno.post(RUTA_DOCUMENTOS, this.compra({ total, pago: null, cambios }));
  };

  quitar = (pagoId: string) => this.g.dueno.post(`${PAGOS}/${pagoId}/quitar`, { motivo: 'No fue así' });

  guardado = async () => Number((await guardadoAl(this.g, this.hoy)).efectivo);

  saldo = (rol: Rol) => saldoDeLaCuenta(this.cuentas[rol]);
}
