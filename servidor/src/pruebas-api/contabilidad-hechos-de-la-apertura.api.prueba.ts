/**
 * CT-ORI-c: no se deshace una baja, una venta, una puesta en uso ni un alta entregada por otro módulo que recogió la
 * apertura, con Contabilidad encendida o apagada. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, crearUbicaciones, datosDeActivo } from './soporte/escenario-de-activos.js';
import {
  activoCon,
  armarApertura,
  exigir,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-de-activos.js';
import { venta } from './soporte/escenario-de-bajas-de-activos.js';
import { ACTIVOS } from './soporte/escenario-de-divisiones.js';
import { cargarSaldo } from './soporte/escenario-de-saldos-de-activos.js';
import * as apertura from './soporte/escenario-de-hechos-de-la-apertura.js';
import { recibirDeOrigen } from './soporte/orden-de-activos-de-origen.js';

const entorno = usarEntornoApi();
let empresa: EmpresaDeApertura;
const ids = {} as Record<'conBaja' | 'vendido' | 'componente' | 'enUso' | 'terreno' | 'terrenoCargado', string>;
let bajaId = '';
let ventaId = '';
let origen: Awaited<ReturnType<typeof recibirDeOrigen>>;

const incluido = (dia: string) => ({ codigo: 'movimiento_incluido_en_la_apertura', dia });

async function terrenoEnUso(): Promise<string> {
  const terrenos = { ...empresa, claseId: await claseDe(empresa.cuenta, 'Terrenos') };
  const id = await activoCon(terrenos, { fecha: '2026-04-05', monto: '9000.00' });
  exigir(await empresa.cuenta.propietario.post(`${ACTIVOS}/${id}/poner-en-uso`, { fechaDeInicioDeUso: '2026-04-12' }));
  return id;
}

async function terrenoDeLaCarga(): Promise<string> {
  const saldo = await cargarSaldo(empresa.cuenta, await claseDe(empresa.cuenta, 'Terrenos'), {
    descripcion: 'Lote de la bodega',
    fechaDeInicioDeUso: '2024-02-01',
    depreciacionAcumuladaContable: '0.00',
    depreciacionAcumuladaFiscal: '0.00',
    vidaUtilRestanteMeses: null,
  });
  return saldo.activoId as string;
}

/** Un principal con un componente que lleva libros, vendidos juntos el 25 de abril. */
async function vendidoConComponente(): Promise<void> {
  ids.vendido = await apertura.enUsoDesdeAbril(empresa);
  const creado = await empresa.cuenta.propietario.post(
    ACTIVOS,
    datosDeActivo(empresa.claseId, { fechaDeAdquisicion: '2026-04-05', activoPadreId: ids.vendido }),
  );
  exigir(creado, 201);
  ids.componente = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: '2026-04-05',
    monto: '300.00',
    documentoDeSoporte: 'Factura',
  };
  exigir(await empresa.cuenta.propietario.post(`${ACTIVOS}/${ids.componente}/costos`, costo), 201);
  await comoPropietario("update activos_fijos.costos set creado_en = '2026-04-05T12:00:00Z' where activo_id = $1", [
    ids.componente,
  ]);
  const uso = { fechaDeInicioDeUso: '2026-04-10' };
  exigir(await empresa.cuenta.propietario.post(`${ACTIVOS}/${ids.componente}/poner-en-uso`, uso));
  const vendida = await empresa.cuenta.propietario.post(apertura.BAJAS, venta(ids.vendido, { fecha: '2026-04-25' }));
  exigir(vendida, 201);
  ventaId = vendida.cuerpo.id as string;
}

beforeAll(async () => {
  empresa = await apertura.empresaDesdeMarzo(entorno, 'hechosapertura');
  ids.terrenoCargado = await terrenoDeLaCarga();
  ids.conBaja = await apertura.enUsoDesdeAbril(empresa);
  ids.enUso = await apertura.enUsoDesdeAbril(empresa);
  ids.terreno = await terrenoEnUso();
  const { localidadId } = await crearUbicaciones(empresa.cuenta);
  origen = await recibirDeOrigen(empresa.cuenta, localidadId);
  bajaId = await apertura.darDeBaja(empresa, ids.conBaja, '2026-04-20');
  await vendidoConComponente();
  await apertura.iniciar(empresa, 'Terrenos', 'Plantaciones productivas');
  await armarApertura(empresa);
});

describe('lo que recogió la apertura no se deshace', () => {
  it('anular una baja anterior al inicio', async () => {
    const accion = () => apertura.anularBaja(empresa, bajaId);

    await apertura.rechaza(entorno, empresa, { ...incluido('20/04/2026'), accion });
  });

  it('anular una venta con un componente que lleva libros: no cambia ninguno de los dos', async () => {
    const [componente] = await comoPropietario<{ estado: string }>(
      'select estado from activos_fijos.activos where id = $1',
      [ids.componente],
    );
    expect(componente!.estado).toBe('dado_de_baja');
    const accion = () => apertura.anularBaja(empresa, ventaId);

    await apertura.rechaza(entorno, empresa, { ...incluido('25/04/2026'), accion });
  });

  it('quitar de uso un activo comprado y puesto en uso antes', async () => {
    const accion = () => apertura.quitarDeUso(empresa, ids.enUso);

    await apertura.rechaza(entorno, empresa, { ...incluido('10/04/2026'), accion });
  });

  it('quitar de uso un terreno comprado antes y uno de la carga inicial', async () => {
    const comprado = () => apertura.quitarDeUso(empresa, ids.terreno);
    const cargado = () => apertura.quitarDeUso(empresa, ids.terrenoCargado);

    await apertura.rechaza(entorno, empresa, { ...incluido('12/04/2026'), accion: comprado });
    await apertura.rechaza(entorno, empresa, { ...incluido('01/02/2024'), accion: cargado });
  });

  it('anular el alta de un activo desde su módulo de origen: el activo, sus costos y sus tramos siguen', async () => {
    const esperado = { codigo: 'alta_incluida_en_la_apertura', dia: '10/04/2026', accion: origen.anular };

    await apertura.rechazaLaOrden(entorno, empresa, esperado);
  });
});

describe('sin partida de apertura del módulo', () => {
  it('la baja del único activo, anterior al inicio, tampoco se anula', async () => {
    const sola = await apertura.empresaDesdeMarzo(entorno, 'hechossinapertura');
    const activoId = await apertura.enUsoDesdeAbril(sola);
    const baja = await apertura.darDeBaja(sola, activoId, '2026-04-20');
    // Sin ningún saldo que enlazar, fijar el inicio ya deja la apertura armada.
    await apertura.iniciar(sola);
    const accion = () => apertura.anularBaja(sola, baja);

    await apertura.rechaza(entorno, sola, { codigo: 'movimiento_en_la_apertura', dia: '20/04/2026', accion });
  });
});
