import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  fijarTopeDeRetiros,
  planillaAprobada,
} from './planilla-pagos.soporte.js';

/** PL-9: el faltante de un retiro dice a dónde va (cuenta por cobrar al custodio o pérdida), como en Cuentas por pagar. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let supervisor: ClienteApi;
let custodioId: string;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Destino faltante',
    usuario: 'propietariodestino',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del destino',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  supervisor = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Supervisor',
    apellidos: 'Del destino',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.pagos.pagar', 'planilla.pagos.anular'],
  });
  custodioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const quetzales = (centavos: number) => (centavos / 100).toFixed(2);

/** Abre un retiro de Q 3,000.00, reparte el recibo de una planilla nueva y marca su entrega. Devuelve lo que sobra. */
async function retiroListoParaLiquidar() {
  const { reciboId, netoCentavos } = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });
  const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Destino ${semana}-${Math.random()}`, '50000.00');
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
  return { ruta: `${RUTA_DE_RETIROS}/${retiro.cuerpo.id}`, sobrante: 300000 - netoCentavos };
}

describe('destino del faltante de un retiro', () => {
  it('sin destino se rechaza y con destino se guarda y se ve en el retiro', async () => {
    const { ruta, sobrante } = await retiroListoParaLiquidar();
    const faltante = {
      devuelto: quetzales(sobrante - 5000),
      faltante: '50.00',
      motivoDeFaltante: 'Billetes rotos que el banco no aceptó',
    };

    const sinDestino = await supervisor.post(`${ruta}/liquidar`, faltante);
    const sinTercero = await supervisor.post(`${ruta}/liquidar`, {
      ...faltante,
      destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
    });
    const alCustodio = await supervisor.post(`${ruta}/liquidar`, {
      ...faltante,
      destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
      custodioTerceroId: await crearTerceroDePrueba(cuenta.propietario, 'Custodio de la finca'),
    });

    expect(sinDestino.estado).toBe(400);
    expect(sinDestino.cuerpo.error.codigo).toBe('destino_del_faltante_obligatorio');
    expect(sinTercero.cuerpo.error.codigo).toBe('custodio_sin_tercero');
    expect(alCustodio.cuerpo).toMatchObject({
      estado: 'liquidado',
      destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
    });
    expect((await cuenta.propietario.get(ruta)).cuerpo.destinoDelFaltante).toBe('cuenta_por_cobrar_al_custodio');
  });

  it('un destino fuera de la lista se rechaza', async () => {
    const { ruta, sobrante } = await retiroListoParaLiquidar();

    const respuesta = await supervisor.post(`${ruta}/liquidar`, {
      devuelto: '0.00',
      faltante: quetzales(sobrante),
      motivoDeFaltante: 'Se perdió el sobre con el efectivo',
      destinoDelFaltante: 'regalo',
    });

    expect(respuesta.estado).toBe(400);
  });

  it('un retiro devuelto completo no lleva destino aunque se mande', async () => {
    const { ruta, sobrante } = await retiroListoParaLiquidar();

    const liquidado = await supervisor.post(`${ruta}/liquidar`, {
      devuelto: quetzales(sobrante),
      faltante: '0.00',
      destinoDelFaltante: 'perdida',
    });

    expect(liquidado.cuerpo).toMatchObject({ estado: 'liquidado', destinoDelFaltante: null });
  });
});
