import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { altaDeTrabajador, fijarReservaFiscal, prepararEscenario } from './planilla-trabajadores.soporte.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/datos-patronales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

const inscrita = {
  estadoDeInscripcion: 'inscrita',
  fechaDeTramite: null,
  numeroPatronal: '123456',
  fechaDeInscripcion: '2024-03-01',
  aplicaIrtra: true,
  motivoSinIrtra: null,
  aplicaIntecap: true,
  motivoSinIntecap: null,
  actividadPredeterminada: 'agricola',
  libroDeSalariosAutorizacion: null,
};

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Patrono', usuario: 'propietariopatrono', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Patrono ajeno', usuario: 'propietarioajenopatrono', modulos });
  // Sin aviso de la reserva (PL-PROV-0, con su propia prueba): aquí se miden los de la inscripción y el IRTRA.
  await fijarReservaFiscal(cuenta);
  await fijarReservaFiscal(otraCuenta);
});

describe('datos patronales por API', () => {
  it('sin registrar y sin trabajadores, devuelve lo de omisión sin avisos; con un trabajador avisa que no está inscrita', async () => {
    const respuesta = await cuenta.propietario.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ registrados: false, estadoDeInscripcion: 'no_inscrita', avisos: [] });

    const escenario = await prepararEscenario(cuenta);
    const alta = await cuenta.propietario.post('/api/planilla/trabajadores', altaDeTrabajador(escenario));
    expect(alta.estado).toBe(201);

    const conTrabajador = await cuenta.propietario.get(RUTA);
    expect(conTrabajador.cuerpo.avisos[0].codigo).toBe('empresa_no_inscrita_en_igss');
  });

  it('se guardan, se leen y dejan el rastro con el antes y el después', async () => {
    const guardado = await cuenta.propietario.put(RUTA, inscrita);

    expect(guardado.estado).toBe(200);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toEqual(guardado.cuerpo);
    expect(guardado.cuerpo).toMatchObject({ registrados: true, numeroPatronal: '123456' });
    expect(guardado.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toEqual(['actividad_agricola_con_irtra']);
    const rastro = await comoPropietario<{ anterior: { antes: { registrados: boolean } } }>(
      "select anterior from core.auditoria where recurso = 'planilla.datos-patronales' and registro_id = $1",
      [cuenta.empresaId],
    );
    expect(rastro).toHaveLength(1);
    expect(rastro[0]!.anterior.antes.registrados).toBe(false);
  });

  it('rechaza una empresa inscrita sin número patronal', async () => {
    const respuesta = await cuenta.propietario.put(RUTA, { ...inscrita, numeroPatronal: null });

    expect(respuesta.estado).toBe(400);
  });

  it('sin IRTRA exige el motivo, lo guarda y quita el aviso', async () => {
    const sinMotivo = await cuenta.propietario.put(RUTA, { ...inscrita, aplicaIrtra: false });
    expect(sinMotivo.estado).toBe(400);

    const motivoSinIrtra = 'Actividad agrícola, no afecta al impuesto de recreación';
    const guardado = await cuenta.propietario.put(RUTA, { ...inscrita, aplicaIrtra: false, motivoSinIrtra });

    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(200);
    expect(guardado.cuerpo).toMatchObject({ aplicaIrtra: false, motivoSinIrtra, aplicaIntecap: true, avisos: [] });
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toEqual(guardado.cuerpo);
  });

  it('otra cuenta sigue sin registrar', async () => {
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo.registrados).toBe(false);
  });

  it('ver y editar son permisos distintos', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['planilla.datos-patronales.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.put(RUTA, inscrita)).estado).toBe(403);
  });
});
