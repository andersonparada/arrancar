import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  APROBACION,
  MES,
  PERMISOS_DE_DECLARACIONES,
  RUTA_DE_DECLARACIONES,
  afiliadoConSueldoMensual,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';

/** PL-8g (E4): la cuota laboral bajada a mano la asume la empresa en cualquier recibo y la boleta del IGSS la incluye. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let planillaId: string;
let ruta: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cuota asumida',
    usuario: 'propietariocuotaasumida',
    modulos: ['terceros', 'planilla'],
  });
  await inscribirEnElIgss(cuenta);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  await entorno.soporte.put('/api/configuracion/planilla.provisiones.indemnizacion', {
    nivel: 'empresa',
    valor: 'ninguna',
    motivo: 'La prueba no provisiona indemnización',
  });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De la cuota',
    permisos: [
      ...PERMISOS_DE_DECLARACIONES,
      'planilla.planillas.aprobar',
      'planilla.declaraciones.ver',
      'planilla.declaraciones.preparar',
    ],
  });
  planillaId = await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: 1, numeroDeAfiliacion: '555001' }),
  });
  const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
  const cuota = recibo.lineas.find((linea: { naturaleza: string }) => linea.naturaleza === 'igss_laboral');
  ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${recibo.id}/lineas/${cuota.id}`;
});

const ajustar = (monto: string) => cuenta.propietario.patch(ruta, { monto, motivo: 'Cuota acordada para la prueba' });

describe('la cuota laboral bajada a mano', () => {
  it('no se puede subir sobre la cuota legal', async () => {
    const respuesta = await ajustar('200.00');

    expect(respuesta.cuerpo.error.codigo).toBe('cuota_laboral_sobre_la_legal');
  });

  it('si después baja el salario, la cuota fijada a mano se recorta a la legal con aviso y conserva su motivo', async () => {
    const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
    const sueldo = recibo.lineas.find((linea: { naturaleza: string }) => linea.naturaleza === 'salario_ordinario');
    expect(sueldo, JSON.stringify(recibo.lineas)).toBeDefined();
    const rutaDelSueldo = ruta.replace(/[^/]+$/, sueldo.id);
    await ajustar('150.00');

    const respuesta = await cuenta.propietario.patch(rutaDelSueldo, { monto: '1000.00', motivo: 'Trabajó menos' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const lineas = respuesta.cuerpo.lineas as { naturaleza: string; monto: string; motivoDeAjuste?: string }[];
    const cuota = lineas.find(({ naturaleza }) => naturaleza === 'igss_laboral')!;
    expect(cuota).toMatchObject({ monto: '48.30', motivoDeAjuste: 'Cuota acordada para la prueba' });
    expect(lineas.find(({ naturaleza }) => naturaleza === 'igss_laboral_asumida')).toBeUndefined();
    const aviso = { codigo: 'cuota_del_igss_recortada', detalle: null };
    expect(respuesta.cuerpo.avisos).toContainEqual({ ...aviso, monto: '48.30' });
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos',
      permisos: ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'],
    });
    const leido = await sinMontos.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`);
    expect(leido.cuerpo[0].avisos).toContainEqual(aviso);
    expect(JSON.stringify(leido.cuerpo)).not.toContain('48.30');
    await cuenta.propietario.patch(rutaDelSueldo, { monto: sueldo.monto, motivo: 'Se deja como estaba' });
  });

  it('deja la diferencia como cuota asumida y la declaración lleva la cuota completa', async () => {
    const respuesta = await ajustar('100.00');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.lineas).toContainEqual(
      expect.objectContaining({ naturaleza: 'igss_laboral_asumida', monto: '93.20' }),
    );
    expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, APROBACION)).estado).toBe(200);
    const declaracion = await aprobador.post(RUTA_DE_DECLARACIONES, { mes: MES });
    expect(declaracion.cuerpo).toMatchObject({ laboral: '193.20', total: '700.00' });
  });
});
