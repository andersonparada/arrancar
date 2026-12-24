import { crearCuentaDeDetalle } from './contabilidad-de-modulos.js';
import {
  crearCuentasDeApertura,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
} from './escenario-de-apertura-api.js';
import { armar, cerrar, esperar, type EmpresaConApertura } from './escenario-de-carga-y-modulos.js';
import type { EntornoApi } from './entorno-api.js';
import { enlazarRol } from './escenario-de-hechos-api.js';

/** Contabilidad desde julio con la carga cerrada sin saldos, y los enlaces de una compra. */
export async function empresaSinSaldos(entorno: EntornoApi, usuario: string): Promise<EmpresaConApertura> {
  const empresa = await empresaConModulosDeApertura(entorno, usuario);
  esperar(await cerrar(empresa));
  esperar(await iniciarContabilidadDeApertura(empresa, { caso: 'posterior', fecha: '2026-07-01' }));
  const cuentas = await crearCuentasDeApertura(empresa);
  const { propietario, conceptoId } = { ...empresa, ...empresa.escenario };
  const mayor = { codigo: '2', nombre: 'Gastos', tipo: 'resultados', esDeDetalle: false, naturaleza: 'deudora' };
  esperar(await propietario.post('/api/contabilidad/cuentas', mayor), 201);
  const iva = await crearCuentaDeDetalle(propietario, { codigo: '1.6', nombre: 'IVA crédito fiscal' });
  const gasto = await crearCuentaDeDetalle(propietario, { codigo: '2.1', nombre: 'Medicinas', resultados: true });
  const porPagar = await crearCuentaDeDetalle(propietario, { codigo: '1.7', nombre: 'Retenciones por pagar' });
  const activos = await crearCuentaDeDetalle(propietario, {
    codigo: '1.8',
    nombre: 'Compras por capitalizar',
    rubro: 'otros_activos',
  });
  for (const [rol, llave, cuentaId] of [
    ['iva_credito_fiscal', null, iva],
    ['gasto_por_concepto', conceptoId, gasto],
    ['retencion_por_pagar', null, porPagar],
    ['puente_compras_de_activos', null, activos],
  ] as const)
    await enlazarRol(empresa.escenario, { rol, llave, cuentaId });
  // Sin saldos no hay partida: armar deja el inicio con su apertura y lo que se registre después es tardío.
  esperar(await armar(empresa));
  return { ...empresa, cuentas };
}
