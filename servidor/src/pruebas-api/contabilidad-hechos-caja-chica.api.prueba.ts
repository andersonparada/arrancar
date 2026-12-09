/**
 * Caja chica contabiliza (CT-11, V-2): abrir el fondo, asignar documentos y vales, reponer, arquear y anular dejan sus
 * partidas, y lo que Caja chica informa (efectivo de los fondos y documentos sin asignar) cuadra con el mayor.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { anularArqueo, arquear, ducientos } from './soporte/caja-chica-arqueos.js';
import { EscenarioDeComprobantes } from './soporte/caja-chica-comprobantes.js';
import { MODULOS_DE_CAJA_CHICA } from './soporte/caja-chica-fondos.js';
import { reponerBien } from './soporte/caja-chica-reposiciones.js';
import {
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  hallazgosDeLaCuenta,
  partidasDelOrigen,
  saldoDeLaCuenta,
} from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_PARTIDAS } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeComprobantes;
const cuentas = {} as Record<'banco' | 'caja' | 'sinAsignar' | 'perdidas', string>;

const enlazar = (rol: string, llave: string | null, cuentaId: string) => enlazarRol(e.libro, { rol, llave, cuentaId });

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'hechoscajachica', [...MODULOS_DE_CAJA_CHICA, 'contabilidad']);
  await fijarElInicioDeLaEmpresa(e.caja.cuenta, haceDias(30));
  await iniciarContabilidad(e.libro, haceDias(30));
  const cliente = e.propietario();
  cuentas.banco = await crearCuentaDeDetalle(cliente, { codigo: '1.4', nombre: 'Banco de la caja' });
  cuentas.caja = await crearCuentaDeDetalle(cliente, { codigo: '1.5', nombre: 'Caja chica' });
  cuentas.sinAsignar = await crearCuentaDeDetalle(cliente, { codigo: '1.6', nombre: 'Documentos por asignar' });
  cuentas.perdidas = await crearCuentaDeDetalle(cliente, { codigo: '2.2', nombre: 'Pérdidas', resultados: true });
  await enlazar('cuenta_bancaria', e.caja.cuentaBancariaId, cuentas.banco);
  await enlazar('caja_chica', null, cuentas.caja);
  await enlazar('documentos_por_asignar', null, cuentas.sinAsignar);
  await enlazar('perdidas_no_deducibles', null, cuentas.perdidas);
});

describe('el fondo, sus comprobantes y su reposición', () => {
  let fondoId: string;
  let comprobantes: string[];

  it('abrir el fondo mueve el efectivo del banco a Caja chica', async () => {
    const fondo = await e.abrirFondo('Caja contable', { monto: '3000.00' });
    fondoId = fondo.id;

    expect(await partidasDelOrigen('caja-chica.aperturas-de-fondo', fondoId)).toBe(1);
    expect(await saldoDeLaCuenta(cuentas.caja)).toBe(300_000);
    expect(await saldoDeLaCuenta(cuentas.banco)).toBe(-300_000);
  });

  it('asignar un documento y un vale baja Caja chica; el documento limpia «documentos por asignar»', async () => {
    const { documentoId } = await e.registrarEnElLibro({ referenciaDeDestino: fondoId });
    const vale = (await e.registrarVale(fondoId)).cuerpo.comprobantes[0];
    const delDocumento = (await e.delFondo(fondoId)).elementos.find((c: any) => c.documentoDeCompraId === documentoId);
    comprobantes = [delDocumento.id, vale.id];

    expect(await saldoDeLaCuenta(cuentas.caja)).toBe(300_000 - 112_000 - 5_000);
    expect(await saldoDeLaCuenta(cuentas.sinAsignar)).toBe(0);
  });

  it('un documento sin asignar queda en «documentos por asignar» y la cuadratura no encuentra diferencias', async () => {
    await e.registrarEnElLibro();

    expect(await saldoDeLaCuenta(cuentas.sinAsignar)).toBe(-112_000);
    const cliente = e.propietario();
    expect(await hallazgosDeLaCuenta(cliente, '1.5 Caja chica')).toEqual([]);
    expect(await hallazgosDeLaCuenta(cliente, '1.6 Documentos por asignar')).toEqual([]);
  });

  it('reponer devuelve el efectivo al fondo y sigue cuadrando', async () => {
    const reposicion = await reponerBien(e, { fondoId, ids: comprobantes });

    expect(await partidasDelOrigen('caja-chica.reposiciones', reposicion.id)).toBe(1);
    expect(await saldoDeLaCuenta(cuentas.caja)).toBe(300_000);
    expect(await hallazgosDeLaCuenta(e.propietario(), '1.5 Caja chica')).toEqual([]);
  });

  it('un faltante de arqueo es una pérdida contra Caja chica; anular el arqueo la cancela', async () => {
    const arqueo = await arquear(fondoId, e.propietario(), {
      conteo: ducientos(14),
      motivoDeDiferencia: 'Se perdió un billete',
      destinoDelFaltante: 'perdida',
    });
    expect(arqueo.estado, JSON.stringify(arqueo.cuerpo)).toBe(201);

    expect(await saldoDeLaCuenta(cuentas.perdidas)).toBe(20_000);
    expect(await saldoDeLaCuenta(cuentas.caja)).toBe(280_000);
    expect(await hallazgosDeLaCuenta(e.propietario(), '1.5 Caja chica')).toEqual([]);

    const anulado = await anularArqueo(arqueo.cuerpo.id, e.propietario());
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await partidasDelOrigen('caja-chica.arqueos', arqueo.cuerpo.id)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.perdidas)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.caja)).toBe(300_000);
  });
});

describe('la cuadratura detecta lo que no explica el auxiliar', () => {
  it('una partida manual en la cuenta la descuadra y la revisión lo dice', async () => {
    const cliente = e.propietario();
    const manual = await cliente.post(RUTA_DE_PARTIDAS, {
      tipo: 'diario',
      fecha: HOY,
      glosa: 'Ajuste a mano',
      referenciaDeRespaldo: 'Hoja de trabajo del contador',
      lineas: [
        { cuentaId: cuentas.caja, debe: '100.00', haber: '0' },
        { cuentaId: cuentas.perdidas, debe: '0', haber: '100.00' },
      ],
    });
    expect(manual.estado, JSON.stringify(manual.cuerpo)).toBe(201);
    expect((await cliente.post(`${RUTA_DE_PARTIDAS}/${manual.cuerpo.id}/contabilizar`, {})).estado).toBe(200);

    const hallazgos = await hallazgosDeLaCuenta(cliente, '1.5 Caja chica');

    expect(hallazgos).toHaveLength(1);
    expect(hallazgos[0]).toContain('Q 100.00');
  });
});
