/**
 * CT-ORI-h2 con Inventarios: una compra anterior al inicio contable, descartada antes del inicio o anulada con la
 * apertura armada, deja la puente como la dice Inventarios y no cambia al armar otra vez.
 */
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { anularDocumento, descartar, documentoDeLaLinea } from './soporte/escenario-de-causa-del-descarte.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { enElInstante } from './soporte/escenario-de-puente-de-activos.js';
import { cerrarLaCarga } from './soporte/escenario-de-puente-de-inventarios.js';
import { lineaDeInventario, registrarDocumento } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
const CUENTAS = ['puente', 'gasto', 'iva', 'proveedores', 'apertura'] as const;

const exigir = (respuesta: { estado: number; cuerpo: any }) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

/** Enlaza la puente de apertura y arma, si iniciar la contabilidad no pudo armar solo. */
async function armarLaApertura({ e, propietario }: EscenarioDeHechosDeInventarios): Promise<void> {
  const cuentaId = await crearCuentaDeDetalle(propietario, { codigo: '1.8', nombre: 'Puente de apertura' });
  exigir(await propietario.put('/api/contabilidad/enlaces/puente_de_apertura', { llave: null, cuentaId }));
  const [inicio] = await comoPropietario<{ armada: boolean }>(
    'select iniciada_en is not null as armada from contabilidad.inicios where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  if (!inicio!.armada) exigir(await propietario.post('/api/contabilidad/inicio/aperturas', {}));
}

/** La empresa opera desde enero, con una compra del día 10, y su contabilidad empieza en febrero. */
async function conUnaCompraDeEnero(
  usuario: string,
  antesDeArmar?: (h: EscenarioDeHechosDeInventarios, lineaId: string) => Promise<unknown>,
) {
  let lineaId = '';
  const h = await prepararHechosDeInventarios(entorno, usuario, {
    inicio: { fecha: '2026-02-01', caso: 'posterior' },
    antesDeIniciar: async (e) => {
      const fechas = { fechaEmision: '2026-01-10', fechaRecepcion: '2026-01-10' };
      const compra = await registrarDocumento(e, { ...fechas, lineas: [lineaDeInventario(e)] });
      lineaId = compra.lineaIds[0]!;
      await antesDeArmar?.({ e, propietario: e.cuenta.propietario } as EscenarioDeHechosDeInventarios, lineaId);
      await cerrarLaCarga(e);
    },
  });
  await armarLaApertura(h);
  exigir(await h.propietario.post('/api/contabilidad/hechos/reprocesar', {}));
  return { h, lineaId };
}

const saldos = (h: EscenarioDeHechosDeInventarios) => Promise.all(CUENTAS.map((nombre) => h.saldo(nombre)));

async function armarOtraVez({ e, propietario }: EscenarioDeHechosDeInventarios): Promise<void> {
  const carga = `/api/empresas/${e.cuenta.empresaId}/carga-inicial`;
  exigir(await propietario.post(`${carga}/reabrir`, { motivo: 'Corregir' }));
  await cerrarLaCarga(e);
  exigir(await propietario.post('/api/contabilidad/hechos/reprocesar', {}));
}

const puenteDeHoy = async ({ propietario }: EscenarioDeHechosDeInventarios) => {
  const hoy = new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' });
  const cuadratura = exigir(await propietario.get(`/api/contabilidad/reportes/cuadraturas?corte=${hoy}`));
  return cuadratura.diferencias.filter(({ cuenta }: { cuenta: string }) => cuenta.startsWith('1.2 '));
};

describe('anular una compra de inventario que recogió la apertura', () => {
  it('la puente vuelve a cero, sigue cuadrando y armar otra vez no cambia nada', async () => {
    const { h, lineaId } = await conUnaCompraDeEnero('recogidoinvanula');
    expect(await h.saldo('puente')).toBe(100_000);

    await anularDocumento(h.propietario, await documentoDeLaLinea(lineaId));

    expect(await h.saldo('puente')).toBe(0);
    expect(await puenteDeHoy(h)).toEqual([]);
    const antes = await saldos(h);
    await armarOtraVez(h);
    expect(await saldos(h)).toEqual(antes);
    expect(await puenteDeHoy(h)).toEqual([]);
  });

  it('descartada antes del inicio, la puente queda en cero y no se asienta nada', async () => {
    const { h } = await conUnaCompraDeEnero('recogidoinvdescarta', (antes, lineaId) =>
      enElInstante('2026-01-20T18:00:00Z', () => descartar(antes, lineaId)),
    );

    expect(await h.saldo('puente')).toBe(0);
    // Lo de enero es anterior a la contabilidad: no lleva partida, y el gasto de ese mes no es de sus libros.
    expect(await h.saldo('gasto')).toBe(0);
    expect(await puenteDeHoy(h)).toEqual([]);
  });
});
