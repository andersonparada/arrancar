/** SOP-1: soporte no registra, no paga ni emite; el propietario envía el mismo cuerpo y pasa. */
import { describe, expect, it } from 'vitest';
import { MODULOS_DE_CAJA_CHICA, EscenarioDeCajaChica, RUTA_DE_FONDOS } from './soporte/caja-chica-fondos.js';
import { RUTA_DE_PAGOS, EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { documentoDePrueba, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { prepararKardex } from './soporte/escenario-de-kardex.js';
import { cuerpoDePartida, empresaConCuentas, RUTA_DE_PARTIDAS } from './soporte/escenario-de-partidas-api.js';
import { METODO } from './soporte/escenario-de-saldos-de-inventario.js';
import { existenciasPorBodega } from './soporte/escenario-de-traslados.js';
import { crearCuentaBancaria, saldoDe } from './soporte/escenarios-de-bancos.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { esperarNoOpera, filasDe, soporteEn } from './soporte/soporte-no-opera.js';
import { CAJAS, TURNOS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();

describe('la cadena de registrar, autorizar y pagar (H-1)', () => {
  it('soporte autoriza lo que otro registró, pero ni registra ni paga', async () => {
    const e = await EscenarioDePagos.preparar(entorno, 'propietariosopcxp', {});
    const { cuenta } = e.mundo.escenario;
    const proveedor = await e.mundo.unProveedor();
    const banco = await crearCuentaBancaria(cuenta.propietario, 'De Q5,000', '5000.00');
    const documento = documentoDePrueba(e.mundo.escenario, {
      proveedorId: proveedor.proveedorId,
      nitEmisor: proveedor.nitEmisor,
      lineas: [{ conceptoId: e.mundo.escenario.conceptoId, total: '1120.00' }],
    });
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    esperarNoOpera(await soporte.post(RUTA_DOCUMENTOS, documento));
    expect(await filasDe(cuenta.empresaId, 'cuentas_por_pagar.documentos')).toEqual([0]);
    const libroId = await e.mundo.documentos.registrar({
      proveedorId: proveedor.proveedorId,
      nitEmisor: proveedor.nitEmisor,
      lineas: [{ conceptoId: e.mundo.escenario.conceptoId, total: '1120.00' }],
    });
    const cargo = (await e.mundo.documentos.fila(libroId))!.id;
    const completado = await cuenta.propietario.post('/api/cuentas-por-pagar/documentos/registrar', {
      documentos: [{ id: cargo }],
    });
    expect(completado.estado, JSON.stringify(completado.cuerpo)).toBe(200);
    const autorizado = await soporte.post('/api/cuentas-por-pagar/documentos/autorizar', { ids: [cargo] });
    expect(autorizado.estado, JSON.stringify(autorizado.cuerpo)).toBe(200);
    await e.contrasena(proveedor, [cargo]);
    const pago = e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }], { cuentaBancariaId: banco });

    esperarNoOpera(await soporte.post(RUTA_DE_PAGOS, pago));
    expect(await saldoDe(cuenta.propietario, banco)).toBe('5000.00');
    const pagado = await e.pagar(pago);
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
    expect(await saldoDe(cuenta.propietario, banco)).toBe('3880.00');
  });
});

describe('soporte en Caja chica, Contabilidad, Inventarios y Ventas y cobros', () => {
  it('no abre un fondo de caja chica', async () => {
    const e = await EscenarioDeCajaChica.preparar(entorno, 'propietariosopcaja', MODULOS_DE_CAJA_CHICA);
    const fondo = e.conCheque('Fondo de soporte');
    const soporte = await soporteEn(entorno, e.cuenta.empresaId);

    esperarNoOpera(await soporte.post(RUTA_DE_FONDOS, fondo));

    expect(await filasDe(e.cuenta.empresaId, 'caja_chica.fondos')).toEqual([0]);
    await e.abrir(fondo);
    expect(await filasDe(e.cuenta.empresaId, 'caja_chica.fondos')).toEqual([1]);
  });

  it('no escribe una partida manual', async () => {
    const e = await empresaConCuentas(entorno, 'sopconta');
    const partida = cuerpoDePartida(e, {
      lineas: [
        { cuentaId: e.banco, debe: '500.00', haber: '0' },
        { cuentaId: e.caja, debe: '0', haber: '500.00' },
      ],
    });
    const soporte = await soporteEn(entorno, e.cuenta.empresaId);

    esperarNoOpera(await soporte.post(RUTA_DE_PARTIDAS, partida));

    expect(await filasDe(e.cuenta.empresaId, 'contabilidad.partidas')).toEqual([0]);
    expect((await e.cuenta.propietario.post(RUTA_DE_PARTIDAS, partida)).estado).toBe(201);
    expect(await filasDe(e.cuenta.empresaId, 'contabilidad.partidas')).toEqual([1]);
  });

  it('no da entrada a la bodega, pero sí elige el método de costeo', async () => {
    const e = await prepararKardex(entorno, 'sopkardex');
    const soporte = await soporteEn(entorno, e.cuenta.empresaId);
    expect((await soporte.post(METODO, { metodo: 'promedio_ponderado' })).estado).toBe(200);
    const entrada = {
      fecha: '2026-03-02',
      bodegaId: e.bodegaId,
      causa: 'produccion_propia',
      soporte: 'Orden 1',
      observaciones: null,
      renglones: [{ articuloId: e.articuloId, cantidad: '10', costoTotal: '125.00', loteId: null, unidadId: null }],
    };
    const existencia = async () => (await existenciasPorBodega(e.cuenta.propietario, e.articuloId))[e.bodegaId] ?? '0';

    esperarNoOpera(await soporte.post('/api/inventarios/entradas', entrada));
    expect(Number(await existencia())).toBe(0);
    const hecha = await e.cuenta.propietario.post('/api/inventarios/entradas', entrada);
    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
    expect(Number(await existencia())).toBe(10);
  });

  it('no abre un turno de caja, aunque sí crea la caja', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Sop turnos',
      usuario: 'propietariosopturnos',
      modulos: ['terceros', 'cuentas-por-cobrar'],
      conCaja: true,
    });
    const soporte = await soporteEn(entorno, cuenta.empresaId);
    const caja = await soporte.post(CAJAS, { nombre: 'Caja uno', localidadId: null, bodegaId: null, activa: true });
    expect(caja.estado, JSON.stringify(caja.cuerpo)).toBe(201);
    const turno = { cajaId: caja.cuerpo.id, fondoInicial: '200.00' };

    esperarNoOpera(await soporte.post(TURNOS, turno));

    expect(await filasDe(cuenta.empresaId, 'cuentas_por_cobrar.turnos')).toEqual([0]);
    const abierto = await cuenta.propietario.post(TURNOS, turno);
    expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
    expect(await filasDe(cuenta.empresaId, 'cuentas_por_cobrar.turnos')).toEqual([1]);
  });
});
