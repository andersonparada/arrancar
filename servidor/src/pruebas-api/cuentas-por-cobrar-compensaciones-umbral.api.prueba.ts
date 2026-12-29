/** COMP-2: el aviso del umbral de bancarización al compensar. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { archivoDeInstalacion } from '../modulos/core/configuracion/infraestructura/archivo-de-instalacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  EscenarioDeCompensaciones,
  exito,
  publicarPermisosDeCompensar,
} from './soporte/escenario-de-compensaciones.js';

const POLITICA = 'cuentas-por-cobrar.compensaciones.al_llegar_al_umbral';
const entorno = usarEntornoApi();
let e: EscenarioDeCompensaciones;

afterEach(() => vi.restoreAllMocks());
afterAll(() => publicarPermisosDeCompensar(false));

beforeAll(async () => {
  publicarPermisosDeCompensar();
  e = await EscenarioDeCompensaciones.preparar(entorno, 'compensarumbral');
});

/** Un cuerpo nuevo que compensa `monto` entre una factura de cada lado. */
async function cuerpoDe(monto: string, cambios: Record<string, unknown> = {}) {
  const [cobrar, pagar] = [await e.porCobrar(monto), await e.porPagar(monto)];
  return e.cuerpo([[cobrar, monto]], [[pagar, monto]], cambios);
}

const anotado = async (id: string) =>
  (
    await comoPropietario<{ aviso: string | null; suma: string }>(
      `select aviso_del_umbral as aviso, suma_del_mes::text as suma
         from cuentas_por_cobrar.compensaciones where id = $1`,
      [id],
    )
  )[0]!;

/** La política puesta en el archivo de la instalación; sin ella manda lo predeterminado, avisar. */
const bloquearEnLaInstalacion = () =>
  vi.spyOn(archivoDeInstalacion, 'valor').mockImplementation((clave) => (clave === POLITICA ? 'bloquear' : undefined));

describe('el aviso del umbral', () => {
  it('bajo el umbral solo va la nota y se guarda lo sumado en el mes', async () => {
    const hecha = exito(await e.compensar(await cuerpoDe('1120.00', { confirmoElUmbral: false })), 201);
    expect(hecha.avisos.join(' ')).toContain('Compensar no es pagar por banco');
    expect(await anotado(hecha.id)).toEqual({ aviso: null, suma: '1120.00' });
  });

  it('al llegar pide confirmar, y sin confirmar no queda nada', async () => {
    const cuerpo = await cuerpoDe('33600.00', { confirmoElUmbral: false });
    const rechazada = await e.compensar(cuerpo);
    expect(rechazada.cuerpo.error?.codigo).toBe('umbral_de_bancarizacion_por_confirmar');
    expect(rechazada.cuerpo.error.mensaje).toContain('llega a Q34,720.00');
    const hecha = exito(await e.compensar({ ...cuerpo, confirmoElUmbral: true }), 201);
    expect(await anotado(hecha.id)).toEqual({ aviso: 'avisar', suma: '34720.00' });
    exito(await e.anular(hecha.id));
  });

  it('configurada para bloquear rechaza, salvo con escritura pública', async () => {
    bloquearEnLaInstalacion();
    const cuerpo = await cuerpoDe('33600.00');
    const rechazada = await e.compensar(cuerpo);
    expect(rechazada.cuerpo.error?.codigo).toBe('compensacion_bloqueada_por_el_umbral');
    const escritura = {
      tipoDeRespaldo: 'escritura_publica',
      numeroDeRespaldo: '15',
      fechaDeRespaldo: HOY,
    };
    const hecha = exito(await e.compensar({ ...cuerpo, ...escritura }), 201);
    expect((await anotado(hecha.id)).aviso).toBeNull();
  });
});
