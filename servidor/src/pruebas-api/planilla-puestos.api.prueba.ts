import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/puestos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let contador = 0;

/** «Cortador de café» de `docs/modulos/diseno-planilla.md` §21.2. */
const datos = (cambios: Record<string, unknown> = {}) => {
  contador += 1;
  return {
    nombre: `Cortador ${contador}`,
    descripcion: null,
    departamentoId: null,
    actividad: 'agricola',
    tipoDePago: 'mixto',
    periodicidad: 'semanal',
    salarioBase: '110',
    unidadDelSalario: 'dia',
    jornada: 'diurna',
    horasSemanales: null,
    destinoDelCosto: 'produccion',
    claseDeTrabajo: 'manual',
    tipoDeContrato: 'obra_determinada',
    ...cambios,
  };
};

const rastro = (id: string) =>
  comoPropietario<{ accion: string }>(
    "select accion from core.auditoria where recurso = 'planilla.puestos' and registro_id = $1 order by creado_en",
    [id],
  );

async function idDelConcepto(clave: string): Promise<string> {
  const lista = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    claveDeSistema: string;
  }>;
  return lista.find((concepto) => concepto.claveDeSistema === clave)!.id;
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Puestos', usuario: 'propietariopuestos', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Puestos ajena', usuario: 'propietariopuestosajena', modulos });
});

describe('puestos por API', () => {
  it('se crea con los conceptos de oficio del tipo de pago y lo que el motor agrega solo', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({ salarioBase: '110.00', unidadDelSalario: 'dia', activo: true });
    expect(creado.cuerpo.conceptos.map((c: { codigo: string }) => c.codigo)).toEqual(['JORNAL', 'DESTAJO']);
    expect(creado.cuerpo.conceptosDeSistema.map((c: { claveDeSistema: string }) => c.claveDeSistema)).toEqual([
      'bonificacion_incentivo',
      'septimo_dia',
      'asueto_pagado',
    ]);
    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).cuerpo).toEqual(creado.cuerpo);
  });

  it('el destajo de Q35 por quintal se guarda con cuatro decimales y se edita con su rastro', async () => {
    const destajo = await idDelConcepto('destajo');
    const jornal = await idDelConcepto('jornal');
    const conceptos = [
      { conceptoId: jornal, valor: '110', cantidad: null },
      { conceptoId: destajo, valor: '35', cantidad: null },
    ];
    const creado = await cuenta.propietario.post(RUTA, datos({ conceptos }));
    const editado = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      datos({ salarioBase: '120', conceptos }),
    );

    expect(creado.cuerpo.conceptos.map((c: { valor: string }) => c.valor)).toEqual(['110.0000', '35.0000']);
    expect(editado.cuerpo.salarioBase).toBe('120.00');
    expect((await rastro(creado.cuerpo.id)).map((r) => r.accion)).toEqual(['corregir']);
  });

  it('no admite el ISR, los descuentos, la especie ni los conceptos de sistema', async () => {
    for (const clave of [
      'isr',
      'anticipo',
      'especie_alimentos_campo',
      'ventaja_economica',
      'bonificacion_incentivo',
      'septimo_dia',
    ]) {
      const conceptos = [{ conceptoId: await idDelConcepto(clave), valor: null, cantidad: null }];
      const respuesta = await cuenta.propietario.post(RUTA, datos({ conceptos }));

      expect(respuesta.estado, clave).toBe(400);
      expect(respuesta.cuerpo.error.codigo).toBe('concepto_no_admitido_en_puesto');
    }
  });

  it('rechaza el nombre repetido y el destajo con salario', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.post(RUTA, datos({ nombre: creado.cuerpo.nombre.toUpperCase() }))).estado).toBe(
      409,
    );
    expect((await cuenta.propietario.post(RUTA, datos({ tipoDePago: 'destajo' }))).estado).toBe(400);
  });

  it('el trabajo manual pagado cada mes avisa; un salario bajo el mínimo también', async () => {
    const mensual = await cuenta.propietario.post(RUTA, datos({ periodicidad: 'mensual' }));
    const bajo = await cuenta.propietario.post(RUTA, datos({ salarioBase: '50' }));

    expect(mensual.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('periodo_de_pago_mayor_al_legal');
    expect(bajo.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('puesto_bajo_minimo');
  });

  it('inactivar, reactivar y eliminar dejan su rastro', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const url = `${RUTA}/${creado.cuerpo.id}`;

    expect((await cuenta.propietario.post(`${url}/inactivar`)).cuerpo.activo).toBe(false);
    expect((await cuenta.propietario.post(`${url}/reactivar`)).cuerpo.activo).toBe(true);
    expect((await cuenta.propietario.delete(url)).estado).toBe(204);

    expect((await rastro(creado.cuerpo.id)).map((r) => r.accion)).toEqual(['inactivar', 'reactivar', 'eliminar']);
    expect((await cuenta.propietario.get(url)).estado).toBe(404);
  });

  it('propone la clase, el contrato y los conceptos según el tipo de pago', async () => {
    const propuesta = await cuenta.propietario.get(`${RUTA}/propuesta?tipoDePago=jornal`);

    expect(propuesta.cuerpo).toMatchObject({ claseDeTrabajo: 'manual', tipoDeContrato: 'obra_determinada' });
    expect(propuesta.cuerpo.conceptos.map((c: { codigo: string }) => c.codigo)).toEqual(['JORNAL']);
  });

  it('otra cuenta no ve los puestos ajenos', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await cuenta.propietario.delete(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
  });
});

describe('montos del puesto por API (planilla.montos.ver)', () => {
  it('sin el permiso, el salario y los valores salen en null y no se pueden escribir', async () => {
    const destajo = await idDelConcepto('destajo');
    const creado = await cuenta.propietario.post(
      RUTA,
      datos({ conceptos: [{ conceptoId: destajo, valor: '35', cantidad: null }] }),
    );
    const caporal = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Caporal',
      apellidos: 'Puestos',
      permisos: ['planilla.puestos.ver', 'planilla.puestos.crear', 'planilla.puestos.editar'],
    });

    const ficha = await caporal.get(`${RUTA}/${creado.cuerpo.id}`);
    const lista = await caporal.get(RUTA);
    const conMontos = await caporal.post(RUTA, datos());
    const sinMontos = await caporal.post(RUTA, datos({ salarioBase: null, unidadDelSalario: null }));

    expect(ficha.cuerpo).toMatchObject({ salarioBase: null, unidadDelSalario: null });
    expect(ficha.cuerpo.conceptos).toEqual([
      expect.objectContaining({ codigo: 'DESTAJO', valor: null, cantidad: null }),
    ]);
    expect(JSON.stringify(lista.cuerpo)).not.toMatch(/"(salarioBase|valor|cantidad)":"\d/);
    expect(conMontos.estado).toBe(400);
    expect(conMontos.cuerpo.error.codigo).toBe('montos_sin_permiso');
    expect(sinMontos.estado).toBe(201);
  });

  it('quien edita sin ver montos no borra los que tiene el puesto', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const caporal = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Otro caporal',
      apellidos: 'Puestos',
      permisos: ['planilla.puestos.ver', 'planilla.puestos.editar'],
    });

    const editado = await caporal.put(
      `${RUTA}/${creado.cuerpo.id}`,
      datos({ nombre: creado.cuerpo.nombre, descripcion: 'Corta café', salarioBase: null, unidadDelSalario: null }),
    );

    expect(editado.estado).toBe(200);
    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).cuerpo).toMatchObject({
      descripcion: 'Corta café',
      salarioBase: '110.00',
    });
  });

  it('el Excel lleva montos: sin el permiso de ver montos no se baja, ni se exporta, ni se importa', async () => {
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Excel',
      apellidos: 'Sin montos',
      permisos: ['planilla.puestos.ver', 'planilla.puestos.exportar', 'planilla.puestos.importar'],
    });

    expect((await sinMontos.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await sinMontos.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos());
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'puestos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('para crear hace falta el permiso de crear', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['planilla.puestos.ver', 'planilla.montos.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.put(`${RUTA}/${randomIdInexistente}`, datos())).estado).toBe(403);
    expect((await lector.delete(`${RUTA}/${randomIdInexistente}`)).estado).toBe(403);
  });
});

const randomIdInexistente = '00000000-0000-4000-8000-000000000000';
