import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CortePorCertificador } from '../modulos/facturacion-fel/aplicacion/motor/corte-por-certificador.js';
import { ProcesarSolicitud } from '../modulos/facturacion-fel/aplicacion/motor/procesar-solicitud.js';
import { TrabajadorFel } from '../modulos/facturacion-fel/aplicacion/motor/trabajador.js';
import { ColaDeSolicitudesPostgres } from '../modulos/facturacion-fel/infraestructura/persistencia/cola-de-solicitudes.postgres.js';
import { MotorDePrueba, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { emitir, fincaDePractica, type FincaDePractica } from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let finca: FincaDePractica;
let otra: FincaDePractica;
let motor: MotorDePrueba;
const cola = new ColaDeSolicitudesPostgres();

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'feltrabaja', nit: '1234567-9' });
  otra = await fincaDePractica(entorno, { usuario: 'felotra', nit: '7654321-8' });
});

beforeEach(async () => {
  await vaciarSolicitudes();
  motor = new MotorDePrueba();
});

const trabajador = () =>
  new TrabajadorFel({
    cola,
    procesar: new ProcesarSolicitud(motor.dependencias()),
    corte: new CortePorCertificador(),
    bloqueados: () => [],
    segundosDeTurno: async () => 60,
    alFallar: (error) => {
      throw error;
    },
    intervaloEnMs: 20,
  });

const sinEntregar = async () =>
  (
    await comoPropietario<{ n: number }>(
      'select count(*)::int as n from facturacion_fel.solicitudes where entregada_al_dueno_en is null',
      [],
    )
  )[0]!.n;

const tomar = (limite: number, pausados: string[] = []) =>
  cola.tomar({ limite, segundos: 60, porEmpresa: 2, pausados });

describe('trabajador del envío', () => {
  it('dos trabajadores certifican y entregan todo, cada factura una vez', async () => {
    const pedidas = [];
    for (const cual of [finca, finca, finca, otra, otra, otra]) pedidas.push(await emitir(cual));
    const [uno, dos] = [trabajador(), trabajador()];

    uno.iniciar();
    dos.iniciar();
    await expect.poll(sinEntregar, { timeout: 15_000, interval: 100 }).toBe(0);
    await uno.detener();
    await dos.detener();

    const ids = pedidas.map((una) => una.solicitudId).sort();
    expect([...motor.certificador.emisiones].sort()).toEqual(ids);
    expect(motor.recibidas.map((una) => una.solicitudId).sort()).toEqual(ids);
  });

  it('por turnos entre empresas: la que tiene mucho pendiente no frena a la otra', async () => {
    for (let i = 0; i < 4; i += 1) await emitir(finca);
    const deLaOtra = await emitir(otra);

    const primera = await tomar(4);

    expect(primera.filter((una) => una.empresaId === finca.empresaId)).toHaveLength(2);
    expect(primera.map((una) => una.id)).toContain(deLaOtra.solicitudId);
    expect(await tomar(4)).toEqual([]);
  });

  it('a un certificador pausado no se le manda nada', async () => {
    await emitir(finca);

    expect(await tomar(4, ['simulador'])).toEqual([]);
    expect(await tomar(4)).toHaveLength(1);
  });
});
