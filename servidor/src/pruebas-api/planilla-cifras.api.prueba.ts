import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let cuentaSinPlanilla: CuentaDePrueba;

type Cifra = Record<string, unknown>;

const tasa = (valor: string, vigenteDesde: string) => ({
  clave: 'igss_laboral_pct',
  vigenteDesde,
  valor,
  fuente: 'Acuerdo de prueba',
});

/** Lo que quedó en la bitácora de superacceso, leído como propietario de la base (la app solo puede agregar). */
async function bitacoraDeCifras(): Promise<Cifra[]> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  const { rows } = await conexion.query(
    `select empresa_id, detalle from core.bitacora_superacceso
     where accion = 'planilla.parametro_agregado' order by creado_en`,
  );
  await conexion.end();
  return rows;
}

/**
 * Las bases de los workers se conservan entre corridas y la app no borra cifras: quien las siembra las limpia, como
 * propietario, para que esta prueba no dependa de una corrida anterior ni deje cifras de prueba a las demás.
 */
async function quitarCifrasDePrueba(): Promise<void> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  for (const tabla of [
    'parametros_legales',
    'salarios_minimos',
    'circunscripciones',
    'escala_de_suspension_sin_igss',
  ]) {
    await conexion.query(`delete from planilla.${tabla} where fuente = 'Acuerdo de prueba'`);
  }
  await conexion.query(`delete from planilla.asuetos_laborales where fuente = 'Decreto de prueba'`);
  await conexion.end();
}

afterAll(quitarCifrasDePrueba);

beforeAll(async () => {
  await quitarCifrasDePrueba();
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Planilla A',
    usuario: 'planillaa',
    modulos: ['terceros', 'planilla'],
  });
  cuentaSinPlanilla = await darDeAltaCuenta(entorno, { nombre: 'Sin Planilla', usuario: 'sinplanilla' });
});

describe('lectura de las cifras de la ley', () => {
  it('cualquier usuario de la cuenta lee los parámetros vigentes en una fecha', async () => {
    const respuesta = await cuenta.propietario.get('/api/planilla/parametros?fecha=2026-06-01');

    const porClave = Object.fromEntries(respuesta.cuerpo.map((p: Cifra) => [p.clave, p.valor]));
    expect(respuesta.estado).toBe(200);
    expect(porClave).toMatchObject({
      igss_laboral_pct: '4.8300',
      igss_patronal_pct: '10.6700',
      bonificacion_incentivo_mensual: '250.0000',
      jornada_total_max_horas: '12.0000',
    });
    expect(porClave).not.toHaveProperty('suspension_sin_igss_pct');
  });

  it('antes de que rijan las cifras de la semilla no hay ninguna vigente', async () => {
    const respuesta = await cuenta.propietario.get('/api/planilla/parametros?fecha=2025-12-31');

    expect(respuesta.cuerpo).toEqual([]);
  });

  it('sin fecha devuelve todo el historial', async () => {
    const respuesta = await cuenta.propietario.get('/api/planilla/parametros');

    expect(respuesta.cuerpo.length).toBeGreaterThanOrEqual(9);
  });

  it('salarios mínimos: seis de la semilla, con el de maquila C2 de §22.2', async () => {
    const respuesta = await cuenta.propietario.get('/api/planilla/parametros/salarios-minimos?fecha=2026-06-01');

    expect(respuesta.cuerpo).toHaveLength(6);
    expect(
      respuesta.cuerpo.find((m: Cifra) => m.actividad === 'exportadora_maquila' && m.circunscripcion === 2),
    ).toMatchObject({ diario: '105.90', mensual: '3221.10' });
  });

  it('circunscripciones (Guatemala es la 1, los otros 21 la 2) y escala del art. 67', async () => {
    const circunscripciones = await cuenta.propietario.get(
      '/api/planilla/parametros/circunscripciones?fecha=2026-06-01',
    );
    const escala = await cuenta.propietario.get('/api/planilla/parametros/suspension?fecha=2026-06-01');

    expect(circunscripciones.cuerpo).toHaveLength(22);
    expect(circunscripciones.cuerpo.filter((c: Cifra) => c.circunscripcion === 1)).toHaveLength(1);
    expect(escala.cuerpo.map((e: Cifra) => e.mesesCubiertos).sort()).toEqual([1, 2, 3]);
    expect(escala.cuerpo.find((e: Cifra) => e.antiguedadMinimaMeses === 2)).toMatchObject({
      comparacion: 'mayor',
      version: 2,
    });
  });

  it('exige sesión, el módulo activo y el permiso de ver', async () => {
    expect((await entorno.nuevoCliente().get('/api/planilla/parametros')).estado).toBe(401);
    expect((await cuentaSinPlanilla.propietario.get('/api/planilla/parametros')).estado).toBe(403);
  });

  it('la fecha debe ser válida', async () => {
    expect((await cuenta.propietario.get('/api/planilla/parametros?fecha=ayer')).estado).toBe(400);
  });
});

describe('agregar cifras (solo soporte)', () => {
  it('el propietario de la cuenta no puede cargar cifras de la ley', async () => {
    const respuesta = await cuenta.propietario.post('/api/planilla/parametros', tasa('9.0000', '2030-01-01'));

    expect(respuesta.estado).toBe(403);
  });

  it('soporte agrega una tasa, la corrige con otra versión y la lectura por fecha respeta ambas', async () => {
    const primera = await entorno.soporte.post('/api/planilla/parametros', tasa('5.0000', '2027-01-01'));
    const corregida = await entorno.soporte.post('/api/planilla/parametros', tasa('4.9000', '2027-01-01'));
    const antes = await cuenta.propietario.get('/api/planilla/parametros?fecha=2026-12-31');
    const despues = await cuenta.propietario.get('/api/planilla/parametros?fecha=2027-06-01');

    expect(primera.estado).toBe(201);
    expect(primera.cuerpo).toMatchObject({ clave: 'igss_laboral_pct', version: 1, valor: '5.0000' });
    expect(corregida.cuerpo).toMatchObject({ version: 2, valor: '4.9000' });
    const igss = (r: { cuerpo: Cifra[] }) => r.cuerpo.find((p) => p.clave === 'igss_laboral_pct');
    expect(igss(antes)).toMatchObject({ valor: '4.8300', version: 2 });
    expect(igss(despues)).toMatchObject({ valor: '4.9000', version: 2 });
  });

  it('cada alta queda en la bitácora de superacceso, sin empresa, con el valor anterior', async () => {
    await entorno.soporte.post('/api/planilla/parametros', tasa('5.2000', '2028-01-01'));

    const entradas = await bitacoraDeCifras();

    const ultima = entradas.at(-1) as { empresa_id: string | null; detalle: Cifra };
    expect(ultima.empresa_id).toBeNull();
    expect(ultima.detalle).toMatchObject({
      tabla: 'planilla.parametros_legales',
      clave: 'igss_laboral_pct',
      vigenteDesde: '2028-01-01',
      version: 1,
      valor: '5.2000',
      anterior: { vigenteDesde: '2027-01-01', version: 2, valor: '4.9000' },
    });
  });

  it('soporte carga y lee las cifras sin empresa activa, y el propietario no usa la ruta de soporte', async () => {
    const alta = await entorno.soporte.post('/api/planilla/parametros', tasa('5.1000', '2029-01-01'));
    const panel = await entorno.soporte.get('/api/plataforma/planilla/parametros?fecha=2029-06-01');

    expect(alta.estado).toBe(201);
    expect(panel.cuerpo.find((p: Cifra) => p.clave === 'igss_laboral_pct')).toMatchObject({ valor: '5.1000' });
    expect((await cuenta.propietario.get('/api/plataforma/planilla/parametros')).estado).toBe(403);
  });

  it('rechaza lo que no cumple: clave desconocida, valor negativo, fecha inexistente, fuente vacía', async () => {
    const malas = [
      { ...tasa('5', '2030-01-01'), clave: 'dias_para_septimo' },
      tasa('-1', '2030-01-01'),
      tasa('5', '2030-02-30'),
      { ...tasa('5', '2030-01-01'), fuente: '' },
    ];

    for (const mala of malas) {
      expect((await entorno.soporte.post('/api/planilla/parametros', mala)).estado, JSON.stringify(mala)).toBe(400);
    }
  });

  it('salario mínimo, circunscripción y escalón nuevos se leen por fecha', async () => {
    const minimo = await entorno.soporte.post('/api/planilla/parametros/salarios-minimos', {
      actividad: 'agricola',
      circunscripcion: 1,
      vigenteDesde: '2027-01-01',
      diario: '130.00',
      mensual: '3954.17',
      fuente: 'Acuerdo de prueba',
    });
    const circunscripcion = await entorno.soporte.post('/api/planilla/parametros/circunscripciones', {
      departamentoCodigo: '05',
      circunscripcion: 1,
      vigenteDesde: '2027-01-01',
      fuente: 'Acuerdo de prueba',
    });
    const escalon = await entorno.soporte.post('/api/planilla/parametros/suspension', {
      antiguedadMinimaMeses: 12,
      mesesCubiertos: 5,
      porcentaje: '50',
      vigenteDesde: '2027-01-01',
      fuente: 'Acuerdo de prueba',
    });
    const vigentes = await cuenta.propietario.get('/api/planilla/parametros/salarios-minimos?fecha=2027-02-01');

    expect([minimo.estado, circunscripcion.estado, escalon.estado]).toEqual([201, 201, 201]);
    expect(vigentes.cuerpo.find((m: Cifra) => m.actividad === 'agricola' && m.circunscripcion === 1)).toMatchObject({
      diario: '130.00',
    });
    expect(
      (await entorno.soporte.post('/api/planilla/parametros/suspension', { ...escalon.cuerpo, porcentaje: '101' }))
        .estado,
    ).toBe(400);
  });
});

describe('calendario de asuetos de la planilla', () => {
  const fechas = (r: { cuerpo: Cifra[] }) => r.cuerpo.map((a) => a.fecha);

  it('trae los asuetos del Código de Trabajo del año, sin el 15 de agosto', async () => {
    const respuesta = await cuenta.propietario.get('/api/planilla/parametros/asuetos/calendario?anio=2026');

    expect(fechas(respuesta)).toContain('2026-04-04');
    expect(fechas(respuesta)).not.toContain('2026-08-15');
    expect(respuesta.cuerpo.find((a: Cifra) => a.fecha === '2026-12-31')).toMatchObject({ medioDia: true });
  });

  it('una ley que agrega o quita un asueto cambia el calendario desde su fecha', async () => {
    const base = { medioDia: false, fuente: 'Decreto de prueba' };
    const agrega = await entorno.soporte.post('/api/planilla/parametros/asuetos', {
      ...base,
      fecha: '2031-03-08',
      efecto: 'agrega',
      nombre: 'Día de la Mujer',
    });
    const quita = await entorno.soporte.post('/api/planilla/parametros/asuetos', {
      ...base,
      fecha: '2031-10-20',
      efecto: 'quita',
      nombre: 'Día de la Revolución',
    });
    const de2031 = await cuenta.propietario.get('/api/planilla/parametros/asuetos/calendario?anio=2031');
    const de2030 = await cuenta.propietario.get('/api/planilla/parametros/asuetos/calendario?anio=2030');

    expect([agrega.estado, quita.estado]).toEqual([201, 201]);
    expect(fechas(de2031)).toContain('2031-03-08');
    expect(fechas(de2031)).not.toContain('2031-10-20');
    expect(fechas(de2030)).toContain('2030-10-20');
    expect((await cuenta.propietario.get('/api/planilla/parametros/asuetos')).cuerpo.length).toBeGreaterThanOrEqual(2);
  });

  it('el propietario no agrega asuetos y el año se valida', async () => {
    const cuerpo = { fecha: '2032-01-02', efecto: 'agrega', nombre: 'X', medioDia: false, fuente: 'Decreto' };

    expect((await cuenta.propietario.post('/api/planilla/parametros/asuetos', cuerpo)).estado).toBe(403);
    expect((await cuenta.propietario.get('/api/planilla/parametros/asuetos/calendario?anio=1800')).estado).toBe(400);
  });
});
