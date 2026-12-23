/** CT-ORI-c: lo que sí se puede deshacer después de armada la apertura. Las pruebas comparten la empresa y van en orden. */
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
import { ACTIVOS } from './soporte/escenario-de-divisiones.js';
import * as apertura from './soporte/escenario-de-hechos-de-la-apertura.js';
import { recibirDeOrigen } from './soporte/orden-de-activos-de-origen.js';

const entorno = usarEntornoApi();
let empresa: EmpresaDeApertura;
let localidadId = '';
const ids = {} as Record<
  | 'control'
  | 'capitalizadoDespues'
  | 'mitadYMitad'
  | 'delInicio'
  | 'vispera'
  | 'sinIniciar'
  | 'tardioBaja'
  | 'tardioUso',
  string
>;
const bajas = {} as Record<'control' | 'delInicio' | 'vispera' | 'sinIniciar', string>;

/** Un activo en uso desde el 10 de abril cuyos costos se capitalizaron el día que se pida (null: hoy, tras el corte). */
async function conCostos(...capitalizados: Array<string | null>): Promise<string> {
  const creado = await empresa.cuenta.propietario.post(
    ACTIVOS,
    datosDeActivo(empresa.claseId, { fechaDeAdquisicion: '2026-04-05' }),
  );
  exigir(creado, 201);
  const id = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: '2026-04-05',
    monto: '500.00',
    documentoDeSoporte: 'Factura',
  };
  for (const dia of capitalizados) {
    const nuevo = await empresa.cuenta.propietario.post(`${ACTIVOS}/${id}/costos`, costo);
    exigir(nuevo, 201);
    if (dia)
      await comoPropietario('update activos_fijos.costos set creado_en = $2 where id = $1', [nuevo.cuerpo.id, dia]);
  }
  exigir(await empresa.cuenta.propietario.post(`${ACTIVOS}/${id}/poner-en-uso`, { fechaDeInicioDeUso: '2026-04-10' }));
  return id;
}

async function bienDeControlDadoDeBaja(): Promise<void> {
  const creado = await empresa.cuenta.propietario.post(
    ACTIVOS,
    datosDeActivo(empresa.claseId, { tipoDeRegistro: 'bien_de_control', fechaDeAdquisicion: '2026-04-05' }),
  );
  exigir(creado, 201);
  ids.control = creado.cuerpo.id as string;
  bajas.control = await apertura.darDeBaja(empresa, ids.control, '2026-04-20');
}

beforeAll(async () => {
  empresa = await apertura.empresaDesdeMarzo(entorno, 'hechospermitidos');
  localidadId = (await crearUbicaciones(empresa.cuenta)).localidadId;
  await bienDeControlDadoDeBaja();
  ids.capitalizadoDespues = await conCostos(null);
  ids.mitadYMitad = await conCostos('2026-04-05T12:00:00Z', null);
  ids.sinIniciar = await apertura.enUsoDesdeAbril(empresa);
  bajas.sinIniciar = await apertura.darDeBaja(empresa, ids.sinIniciar, '2026-04-20');
  ids.delInicio = await apertura.enUsoDesdeAbril(empresa);
  bajas.delInicio = await apertura.darDeBaja(empresa, ids.delInicio, apertura.INICIO);
  ids.vispera = await apertura.enUsoDesdeAbril(empresa);
  bajas.vispera = await apertura.darDeBaja(empresa, ids.vispera, '2026-05-31');
  ids.tardioBaja = await apertura.enUsoDesdeAbril(empresa);
  ids.tardioUso = await activoCon(empresa, { fecha: '2026-04-05', monto: '700.00' });
  await apertura.iniciar(empresa, 'Plantaciones productivas');
});

describe('antes de armar la apertura', () => {
  it('con la contabilidad iniciada pero sin apertura, nada se bloquea', async () => {
    exigir(await apertura.anularBaja(empresa, bajas.sinIniciar));
  });
});

describe('con la apertura armada', () => {
  beforeAll(() => armarApertura(empresa));

  it('la baja de un bien de control anterior al inicio se anula', async () => {
    exigir(await apertura.anularBaja(empresa, bajas.control));
  });

  it('quitar de uso un activo cuyo costo se capitalizó todo después del corte; con uno de antes, no', async () => {
    exigir(await apertura.quitarDeUso(empresa, ids.capitalizadoDespues));
    const accion = () => apertura.quitarDeUso(empresa, ids.mitadYMitad);

    await apertura.rechaza(entorno, empresa, {
      codigo: 'movimiento_incluido_en_la_apertura',
      dia: '10/04/2026',
      accion,
    });
  });

  it('el hecho con la fecha del inicio pasa; el del día anterior, no', async () => {
    exigir(await apertura.anularBaja(empresa, bajas.delInicio));
    const accion = () => apertura.anularBaja(empresa, bajas.vispera);

    await apertura.rechaza(entorno, empresa, {
      codigo: 'movimiento_incluido_en_la_apertura',
      dia: '31/05/2026',
      accion,
    });
  });

  it('baja, puesta en uso y alta de origen registradas tarde se deshacen', async () => {
    const baja = await apertura.darDeBaja(empresa, ids.tardioBaja, '2026-04-25');
    const uso = { fechaDeInicioDeUso: '2026-04-15', porcentajeFiscal: '20.00', vidaUtilContableMeses: 12 };
    exigir(await empresa.cuenta.propietario.post(`${ACTIVOS}/${ids.tardioUso}/poner-en-uso`, uso));
    const origen = await recibirDeOrigen(empresa.cuenta, localidadId);

    exigir(await apertura.anularBaja(empresa, baja));
    exigir(await apertura.quitarDeUso(empresa, ids.tardioUso));
    await expect(origen.anular()).resolves.toEqual({ activoId: origen.activoId });
    const vivas = await comoPropietario(
      `select 1 from contabilidad.partidas p where p.empresa_id = $1 and p.origen_documento_id in ($2, $3)
        and p.estado = 'contabilizada' and p.reversa_de_id is null
        and not exists (select 1 from contabilidad.partidas r where r.reversa_de_id = p.id and r.estado <> 'anulada')`,
      [empresa.cuenta.empresaId, baja, origen.activoId],
    );
    expect(vivas).toEqual([]);
  });

  it('otra empresa de la cuenta sin contabilidad iniciada no se bloquea', async () => {
    const { propietario } = empresa.cuenta;
    const otra = await propietario.post('/api/empresas', { nombre: 'Sin contabilidad' });
    exigir(otra, 201);
    exigir(await propietario.put('/api/sesion/empresa-activa', { empresaId: otra.cuerpo.id }));
    const claseId = await claseDe(empresa.cuenta, 'Instalaciones y mobiliario');
    const allá = { ...empresa, claseId, cuenta: { ...empresa.cuenta, empresaId: otra.cuerpo.id as string } };
    exigir(await propietario.put(`/api/empresas/${otra.cuerpo.id}/carga-inicial`, { fechaDeInicio: '2026-03-01' }));
    const activoId = await apertura.enUsoDesdeAbril(allá);
    const baja = await apertura.darDeBaja(allá, activoId, '2026-04-20');

    exigir(await apertura.anularBaja(allá, baja));
    exigir(await propietario.put('/api/sesion/empresa-activa', { empresaId: empresa.cuenta.empresaId }));
  });

  it('lo registrado tarde que recoge una apertura rearmada ya no se deshace', async () => {
    const baja = await apertura.darDeBaja(empresa, ids.tardioBaja, '2026-04-25');
    await apertura.reabrirCarga(empresa);
    await apertura.cerrarCarga(empresa);
    const accion = () => apertura.anularBaja(empresa, baja);

    await apertura.rechaza(entorno, empresa, {
      codigo: 'movimiento_incluido_en_la_apertura',
      dia: '25/04/2026',
      accion,
    });
  });
});
