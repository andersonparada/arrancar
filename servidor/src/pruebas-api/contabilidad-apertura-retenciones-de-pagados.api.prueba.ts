/**
 * CT-6, caso b: las retenciones de un saldo inicial que ya se pagó antes del inicio contable no se asientan en
 * `retenciones_de_apertura` (no se sabe si se enteraron): quedan como pendiente de la apertura. Las de un saldo con saldo
 * al corte sí se asientan. Decisión provisional: revisar con el contador.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  cargarSaldosIniciales,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
  crearCuentasDeApertura,
  RUTA_DE_INICIO,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-api.js';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EmpresaDeApertura;

beforeAll(async () => {
  e = await empresaConModulosDeApertura(entorno, 'ctretencionespagadas');
  await cargarSaldosIniciales(e);
  const pagado = await new DocumentosPorPagarDePrueba(e.escenario, HOY).sembrarSaldoInicial({
    fechaEmision: '2025-12-20',
    vencimiento: '2026-01-20',
    saldoAlInicio: '300',
    retencionesPorPracticar: '20',
  });
  await consultar(
    `insert into cuentas_por_pagar.ajustes_de_saldo (empresa_id, proveedor_id, documento_id, monto, fecha, causa, motivo)
     select empresa_id, proveedor_id, id, 300, '2026-02-10', 'no_recuperable', 'Se pagó con el sistema anterior'
       from cuentas_por_pagar.documentos where id = $1`,
    [pagado],
  );
  const cierre = await e.propietario.post(`/api/empresas/${e.empresaId}/carga-inicial/cerrar`, { motivo: 'Prueba' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  expect((await iniciarContabilidadDeApertura(e, { caso: 'posterior', fecha: '2026-07-01' })).estado).toBe(200);
  await crearCuentasDeApertura(e);
});

describe('retenciones de saldos iniciales ya pagados al iniciar en caso b', () => {
  it('solo cuenta las del saldo con saldo al corte y avisa de las del pagado', async () => {
    const vista = await e.propietario.get(`${RUTA_DE_INICIO}/vista-previa-de-aperturas?fecha=2026-07-01`);

    expect(vista.estado, JSON.stringify(vista.cuerpo)).toBe(200);
    const porPagar = vista.cuerpo.modulos.find((m: { modulo: string }) => m.modulo === 'cuentas-por-pagar');
    expect(porPagar.saldoNeto).toBe('-750.00');
    expect(porPagar.lineas.filter((l: { rol: string }) => l.rol === 'retenciones_de_apertura')).toEqual([
      expect.objectContaining({ haber: '50.00', debe: '0.00' }),
    ]);
    expect(porPagar.pendientes).toHaveLength(1);
    expect(porPagar.pendientes[0]).toContain('Q20.00');
  });
});
