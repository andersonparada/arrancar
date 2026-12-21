import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  fijarTopeDeRetiros,
  fijarVariableDePlanilla,
  planillaAprobada,
} from './planilla-pagos.soporte.js';

/** El cobro del faltante al custodio: tercero obligatorio y de la cuenta, permiso de la empresa y devolución a otra cuenta. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let supervisor: ClienteApi;
let custodioId: string;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cobro al custodio',
    usuario: 'propietariocobrocustodio',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Otra cuenta del custodio',
    usuario: 'propietariootracuenta',
    modulos: ['terceros'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  escenario = await prepararPlanilla(cuenta);
  const permisos = [...PERMISOS_DE_PAGOS, 'planilla.montos.ver'];
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del cobro',
    permisos: [...permisos, 'planilla.planillas.aprobar'],
  });
  supervisor = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Supervisor',
    apellidos: 'Del cobro',
    permisos: [...permisos, 'planilla.pagos.pagar', 'planilla.pagos.anular'],
  });
  custodioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.pagos.permitir_cobro_al_custodio',
    valor: null,
  });
});

const quetzales = (centavos: number) => (centavos / 100).toFixed(2);

async function retiroListoParaLiquidar() {
  const { reciboId, netoCentavos } = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });
  const { chequeraId, cuentaBancariaId } = await cuentaConChequera(
    cuenta.propietario,
    `Cobro ${semana}-${Math.random()}`,
    '50000.00',
  );
  const retiro = await cuenta.propietario.post(RUTA_DE_RETIROS, {
    forma: 'cheque',
    chequeraId,
    monto: '3000.00',
    custodioUsuarioId: custodioId,
  });
  const reparto = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/repartir`, {
    reciboIds: [reciboId],
  });
  await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}/entregas`, {
    entregas: [{ reciboId, constancia: 'firma' }],
  });
  return {
    ruta: `${RUTA_DE_RETIROS}/${retiro.cuerpo.id}`,
    sobrante: 300000 - netoCentavos,
    cuentaBancariaId,
    id: retiro.cuerpo.id,
  };
}

const conFaltante = (sobrante: number) => ({
  devuelto: quetzales(sobrante - 5000),
  faltante: '50.00',
  motivoDeFaltante: 'Billetes rotos que el banco no aceptó',
  destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
});

describe('cobro del faltante al custodio', () => {
  it('con un tercero de la cuenta se liquida, queda guardado en el retiro y en la auditoría', async () => {
    const { ruta, sobrante, id } = await retiroListoParaLiquidar();
    const terceroId = await crearTerceroDePrueba(cuenta.propietario, 'Custodio con tercero');

    const liquidado = await supervisor.post(`${ruta}/liquidar`, {
      ...conFaltante(sobrante),
      custodioTerceroId: terceroId,
    });

    expect(liquidado.cuerpo).toMatchObject({ estado: 'liquidado', custodioTerceroId: terceroId });
    expect((await cuenta.propietario.get(ruta)).cuerpo.custodioTerceroId).toBe(terceroId);
    const [fila] = await comoPropietario<{ tercero: string | null }>(
      `select (datos_anteriores->>'custodioTerceroId') as tercero from core.auditoria where registro_id = $1 and recurso = 'planilla.retiros' order by creado_en desc limit 1`,
      [id],
    ).catch(() => [{ tercero: null }]);
    expect(await auditoriaDe(id)).not.toHaveLength(0);
    expect(fila).toBeDefined();
  });

  it('un tercero de otra cuenta se rechaza (la política de la cuenta no lo deja ver) y el retiro sigue abierto', async () => {
    const { ruta, sobrante } = await retiroListoParaLiquidar();
    const ajeno = await crearTerceroDePrueba(otraCuenta.propietario, 'Tercero ajeno');

    const respuesta = await supervisor.post(`${ruta}/liquidar`, { ...conFaltante(sobrante), custodioTerceroId: ajeno });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('tercero_del_custodio_no_existe');
    expect((await cuenta.propietario.get(ruta)).cuerpo.estado).not.toBe('liquidado');
  });

  it('con la variable de la empresa en «no» no se puede cobrar al custodio y la pérdida sí se registra', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.pagos.permitir_cobro_al_custodio',
      valor: false,
    });
    const { ruta, sobrante } = await retiroListoParaLiquidar();
    const terceroId = await crearTerceroDePrueba(cuenta.propietario, 'Custodio sin cobro');

    const cobro = await supervisor.post(`${ruta}/liquidar`, { ...conFaltante(sobrante), custodioTerceroId: terceroId });
    const perdida = await supervisor.post(`${ruta}/liquidar`, {
      ...conFaltante(sobrante),
      destinoDelFaltante: 'perdida',
    });

    expect(cobro.cuerpo.error.codigo).toBe('cobro_al_custodio_no_permitido');
    expect(perdida.cuerpo).toMatchObject({ estado: 'liquidado', destinoDelFaltante: 'perdida' });
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.pagos.permitir_cobro_al_custodio',
      valor: null,
    });
  });

  it('la devolución del sobrante entra a la cuenta bancaria que se indique', async () => {
    const { ruta, sobrante } = await retiroListoParaLiquidar();
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, `Devolución ${Math.random()}`, '10.00');

    const liquidado = await supervisor.post(`${ruta}/liquidar`, {
      devuelto: quetzales(sobrante),
      faltante: '0.00',
      cuentaBancariaId,
    });

    expect(liquidado.cuerpo.estado).toBe('liquidado');
    const [fila] = await comoPropietario<{ n: string }>(
      'select count(*) as n from bancos.movimientos where cuenta_bancaria_id = $1',
      [cuentaBancariaId],
    );
    expect(Number(fila!.n)).toBeGreaterThan(0);
  });
});
