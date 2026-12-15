import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  APROBACION,
  MES,
  PERMISOS_DE_DECLARACIONES,
  RUTA_DE_DECLARACIONES,
  RUTA_DEL_ISR,
  afiliadoConSueldoMensual,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';

/**
 * PL-10: lo que cambia después de pagar o presentar. El ISR pagado de un mes avisa si luego se aprueba otra planilla de
 * ese mes, y aprobar una planilla mientras se presenta la declaración del mes no deja la declaración con una cifra vieja.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let segunda: string;
let tercera: string;
let declaracionId: string;
let cuentaBancariaId: string;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Concurrencia',
    usuario: 'propietarioconcurrencia',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Concurrente',
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar'],
  });
  const afiliado = (n: number) => afiliadoConSueldoMensual(cuenta, { n, numeroDeAfiliacion: `77${n}01` });
  // Estas pruebas cuentan el ISR por devengo (marzo); el criterio de pago se prueba en `planilla-isr-retenido`.
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.isr.mes_de_retencion',
    valor: 'devengo',
  });
  await planillaDeMarzo(cuenta, { escenario: await afiliado(30), aprobador });
  segunda = await planillaDeMarzo(cuenta, { escenario: await afiliado(31) });
  tercera = await planillaDeMarzo(cuenta, { escenario: await afiliado(32) });
  cuentaBancariaId = (await cuentaConChequera(cuenta.propietario, 'Concurrencia', '50000.00')).cuentaBancariaId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

describe('el ISR ya pagado cuyo mes cambia', () => {
  it('avisa en el mes y en los avisos generales cuando se aprueba otra planilla de ese mes', async () => {
    const pago = await cuenta.propietario.post(RUTA_DEL_ISR, { mes: MES, cuentaBancariaId });
    const igual = await cuenta.propietario.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`);
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${segunda}/aprobar`, APROBACION);
    const distinto = await cuenta.propietario.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`);
    const generales = await cuenta.propietario.get(`${RUTA_DE_DECLARACIONES}/avisos`);

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(igual.cuerpo).toMatchObject({ retenido: '400.00', avisos: [] });
    expect(distinto.cuerpo).toMatchObject({
      retenido: '800.00',
      avisos: [{ codigo: 'isr_retenido_con_diferencia', detalle: MES }],
    });
    expect(generales.cuerpo).toContainEqual({ codigo: 'isr_retenido_con_diferencia', detalle: MES });
  });

  it('anular el pago y pagar otra vez deja el mes sin diferencia', async () => {
    const pagoId = (await cuenta.propietario.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`)).cuerpo.pago.id;
    await cuenta.propietario.post(`${RUTA_DEL_ISR}/${pagoId}/anular`, { motivo: 'Faltaba una planilla del mes' });
    const nuevo = await cuenta.propietario.post(RUTA_DEL_ISR, { mes: MES, cuentaBancariaId });
    const mes = await cuenta.propietario.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`);

    expect(nuevo.cuerpo.monto).toBe('800.00');
    expect(mes.cuerpo.avisos).toEqual([]);
  });
});

describe('aprobar mientras se presenta la declaración del mes', () => {
  /** Una transacción del dueño que ya tiene bloqueada la declaración, como `MarcarPresentada` en medio de su trabajo. */
  async function presentandoSinConfirmar(): Promise<pg.Client> {
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await conexion.connect();
    await conexion.query('begin');
    await conexion.query('select id from planilla.declaraciones_de_igss where id = $1 for update', [declaracionId]);
    return conexion;
  }

  it('aprobar espera a que la presentación confirme y entonces encuentra el mes presentado', async () => {
    const preparada = await cuenta.propietario.post(RUTA_DE_DECLARACIONES, { mes: MES });
    expect(preparada.estado, JSON.stringify(preparada.cuerpo)).toBe(201);
    declaracionId = preparada.cuerpo.id;
    const presentando = await presentandoSinConfirmar();
    try {
      const aprobando = aprobador.post(`${RUTA_DE_PLANILLAS}/${tercera}/aprobar`, APROBACION);
      const pendiente = Symbol('pendiente');
      const aunSinRespuesta = await Promise.race([aprobando, new Promise((r) => setTimeout(() => r(pendiente), 800))]);
      await presentando.query(
        `update planilla.declaraciones_de_igss set estado = 'presentada', numero_de_planilla_igss = 'PL-CONC-1',
           fecha_de_presentacion = current_date where id = $1`,
        [declaracionId],
      );
      await presentando.query('commit');

      expect(aunSinRespuesta).toBe(pendiente);
      const respuesta = await aprobando;
      expect(respuesta.estado).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('mes_de_igss_presentado');
    } finally {
      await presentando.end();
    }
  });
});
